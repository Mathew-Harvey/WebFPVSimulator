/*
 * northpole.js: the colours of the North Pole Workshop (src/maps/northpole/).
 * A family with no assets, as ./arctic.js is: the village and the toy hall
 * are one particular place, built in their own map's files, but every colour
 * the kit draws has to be in the kit's table, so this is the map's share of
 * it and nothing else (./catalog.js, FAMILIES).
 *
 * The snow, the ice, the firs and the bark are Hyoura Island's own
 * (arSnow, arIce, arFir, arBark), so they are not here. What is here is
 * Christmas in the town's palette: a toy hall of warm timber, the red and
 * green of the paint the elves use, candy stripe, gingerbread and icing,
 * the gold of the trim, and the lights. The lights are flat (unlit), which
 * at dusk is what is left bright, as the town's lit windows are.
 *
 * The map merges each chunk's batches into one a look with the colour on
 * the vertices (src/maps/sunny/palette.js), so a colour here costs no draw
 * call of its own.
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

/* The town's shadow tints, and a warm one under the timber. */
const T = 0x6f6790;
const TD = 0x5c5680;
const WARM = 0x6a4a6a;

export const MATERIALS = {
  /* the toy hall: timber walls, the floor boards, the beams, the roof */
  npTimber: { c: 0xb0784c, tint: WARM },
  npTimberDark: { c: 0x7c5038, tint: 0x4a3450 },
  npBoards: { c: 0xf0c48a, tint: WARM, noReceive: true },
  /* The hall's inside lining: unlit, so the low sun through the windows
   * cannot light it, at the warm tone of a room lit by its lamps. The
   * ink draws its edges. */
  npLining: { f: 0xa87452, noCast: true, light: true },
  npLiningDark: { f: 0x7a5038, noCast: true, light: true },
  npTreeIn: { c: 0x3fae6a, tint: 0x2c5a5a },
  npTreeInDark: { c: 0x2f8a56, tint: 0x24484e },
  npBeam: { c: 0x6a4430, tint: 0x40304a },
  npRoof: { c: 0x8c3a3a, tint: 0x52304e },
  npRoofSnow: { c: 0xf6f3f7, tint: 0x9ca2cf },
  npBrick: { c: 0xa0503e, tint: 0x5a3450 },
  npBrickDark: { c: 0x6e3a32, tint: 0x40283e },
  npStone: { c: 0xb9b2b8, tint: TD },
  npSoot: { c: 0x2c2830, tint: 0x1e1c26 },
  /* the paint the elves use, and the trim */
  npRed: { c: 0xd23c3a, tint: 0x6a3456 },
  npGreen: { c: 0x2f8a5a, tint: 0x2c4a5a },
  npGreenDark: { c: 0x22603e, tint: 0x203a48 },
  npGold: { c: 0xe8b83c, tint: 0x806048 },
  npCream: { c: 0xf4ecda, tint: T },
  npWhite: { c: 0xfbf9f4, tint: 0x8a83a8 },
  npBlue: { c: 0x3f6ab0, tint: 0x2f3966 },
  npPink: { c: 0xf08aa8, tint: 0x7a4a6a },
  npPurple: { c: 0x8a5ab8, tint: 0x4a3a6a },
  npSteel: { c: 0x9aa3ad, tint: 0x5c5a7c },
  npIron: { c: 0x2f2e38, tint: 0x22202e },
  npBelt: { c: 0x3a3842, tint: 0x24222e },
  /* candy stripe: the stripes are boxes in two colours, not a texture */
  npCandyRed: { c: 0xe0383e, tint: 0x6a3456 },
  npCandyWhite: { c: 0xfdf8f4, tint: 0x8a83a8 },
  /* gingerbread, its icing and its sweets */
  npGinger: { c: 0xb8743c, tint: 0x5e3c4e },
  npGingerDark: { c: 0x8a5228, tint: 0x4a3044 },
  npIcing: { c: 0xfffaf4, tint: 0x9a94b8 },
  /* the rink's ice and the lake's, a touch bluer than the bergs */
  npRinkIce: { c: 0xcfeaf4, tint: 0x6f92bc, noCast: true },
  npLakeIce: { c: 0xa8d4e6, tint: 0x4f73a6, noCast: true },
  /* hay in the stable */
  npHay: { c: 0xe2c060, tint: 0x806a50 },
  /* the lights: windows, lanterns, the string lights' bulbs, the star.
   * `light` keeps them at full colour at any hour, as LIGHTS does in
   * ./kit.js: at dusk they are what is left bright. */
  npWindow: { f: 0xffd88a, noCast: true, light: true },
  npWindowWarm: { f: 0xffb85a, noCast: true, light: true },
  npBulbRed: { f: 0xff5a4a, noCast: true, light: true },
  npBulbGreen: { f: 0x6af0a0, noCast: true, light: true },
  npBulbGold: { f: 0xffe27a, noCast: true, light: true },
  npBulbBlue: { f: 0x8ac4ff, noCast: true, light: true },
  npStar: { f: 0xfff2a8, noCast: true, light: true },
  npFire: { f: 0xff8a3a, noCast: true, light: true },
  /* The map's own copies of Hyoura Island's snow, ice, firs and bark, so
   * this map can draw them in two bands (below) without changing Hyoura. */
  npSnow: { c: 0xf6f3f7, tint: 0x9ca2cf },
  /* the snow on a fir's tiers, drawn as a whorl like the tier under it
   * (CONIFER_TONES in ./kit.js), so it lies in clumps on the boughs */
  npSnowTip: { c: 0xf6f3f7, tint: 0x9ca2cf },
  npIce: { c: 0xdff3f7, tint: 0x6f92bc },
  npIceDeep: { c: 0x9fd4e6, tint: 0x4f73a6 },
  npIceBlue: { c: 0x6fb6d6, tint: 0x3d5c94 },
  npFir: { c: 0x3f6656, tint: 0x2c3e52 },
  npFirDark: { c: 0x30524a, tint: 0x24324a },
  npBark: { c: 0x5a463e, tint: 0x3a3048 },
};

/*
 * TWO BANDS, a manga page's light and shade with nothing between, as the
 * house maps' rooms are (src/props/homes.js). The owner, 2026-12-06, on the
 * first mock up: "currently it looks like poly world, but we need manga
 * comic or cell shading". Three bands put a middle tone on every face turned
 * part way from the sun, which is what reads as plastic polygons; two put
 * each face in the light or in its tinted shade, and the map's black pen
 * (src/maps/northpole/index.js) draws the edge between them. The same
 * program with a two texel ramp instead of three: no cost.
 */
for (const spec of Object.values(MATERIALS)) {
  if (spec.c !== undefined) {
    spec.bands = 2;
  }
}
