/*
 * downhill.js: the colours of the two downhill bike courses
 * (src/maps/downhill/): Sakamichi Steps, a hillside harbour town, and
 * Raijin Ridge, a red rock ridge of pine. A family with no assets, as
 * ./northpole.js is: every colour the kit draws has to be in the kit's
 * table, so this is the maps' share of it (./catalog.js, FAMILIES).
 *
 * The town is a Japanese harbour town in late afternoon, as a mangaka
 * would ink it: plaster walls in cream and pale ochre, cedar board, blue
 * and terracotta tile, grey stone stairs, cobbles, the tram street's
 * asphalt and the canal's green water, lanterns and noren in red and indigo.
 * The ridge is red rock and ochre dirt under dark pine, timber built
 * features, and the tape, banners and kit of a race.
 *
 * TWO BANDS, the owner's "comic cell shaded and less poly world styling"
 * of 2026-12-22: every lit colour is drawn in light or in its tinted shade
 * with nothing between, and the map's pen inks the edge (houseInk in
 * src/maps/sqbando/draw.js). The map merges each chunk's batches into one a
 * look with the colour on the vertices (src/maps/sunny/palette.js), so a
 * colour here costs no draw call of its own.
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
  /* THE TOWN: walls, boards, tile, stone */
  dhPlaster: { c: 0xf0e2c4, tint: T },
  dhPlasterOchre: { c: 0xe6c48a, tint: WARM },
  dhPlasterPink: { c: 0xe8b8a4, tint: WARM },
  dhPlasterBlue: { c: 0xb8cede, tint: 0x5c6890 },
  dhPlasterGreen: { c: 0xb4c8a0, tint: 0x5a6a80 },
  dhPlasterRust: { c: 0xcf7f58, tint: 0x663a52 },
  dhWallStone: { c: 0x9c917f, tint: 0x524c68 },
  dhShutter: { c: 0x4c7a5c, tint: 0x2a4054 },
  dhShutterBlue: { c: 0x4a78a0, tint: 0x283a66 },
  dhBougain: { c: 0xd8488e, tint: 0x6e2a66 },
  dhPot: { c: 0xb8623e, tint: 0x5a2e46 },
  dhCedar: { c: 0x8a5a3c, tint: 0x4a3248 },
  dhCedarDark: { c: 0x5e3c2c, tint: 0x382840 },
  dhTileBlue: { c: 0x4a5e86, tint: 0x2c3256 },
  dhTileTerra: { c: 0xc0603c, tint: 0x5e3048 },
  dhTileGrey: { c: 0x6a6a74, tint: 0x3c3a52 },
  dhConcrete: { c: 0xbcb6a8, tint: 0x6a6684 },
  dhConcreteDark: { c: 0x8c877e, tint: 0x4c4a62 },
  dhStone: { c: 0xa8a49c, tint: 0x5c5a76 },
  dhStoneDark: { c: 0x7c7872, tint: 0x46445a },
  dhCobble: { c: 0x9a8e80, tint: 0x54506a, noCast: true },
  /* the setts the tyres have worn pale, and the mossy ones at the kerb */
  dhCobbleLine: { c: 0xb0a494, tint: 0x605c78, noCast: true },
  dhCobbleEdge: { c: 0x84806c, tint: 0x484a5e, noCast: true },
  dhAsphalt: { c: 0x5a5860, tint: 0x36344a, noCast: true },
  dhLine: { c: 0xf4f0e6, tint: 0x8a83a8, noCast: true },
  dhRail: { c: 0x8a8c96, tint: 0x4a4a60 },
  dhWater: { c: 0x3e8a86, tint: 0x24485a, noCast: true },
  dhPuddle: { c: 0x72868c, tint: 0x3a4652, noCast: true },
  dhWindow: { c: 0x2c3444, tint: 0x1a1e2c },
  /* the glass of walls that have a room behind them, a town's in long bands and
   * a house's by the window: the same two paints a hair off, so that
   * ../maps/downhill/skin.js knows it by its hue and can put a light on in it
   * when it is dark */
  dhPane: { c: 0x2c3446, tint: 0x1a1e2c },
  dhCityGlass: { c: 0x2c3445, tint: 0x1a1e2c },
  dhCityNavy: { c: 0x26346b, tint: 0x161e40 },
  dhWindowLit: { f: 0xffd88a, noCast: true, light: true },
  dhFrame: { c: 0xeee8da, tint: 0x8a83a8 },
  dhNorenRed: { c: 0xc83a36, tint: 0x5e2c48 },
  dhNorenIndigo: { c: 0x2e3c6a, tint: 0x1c2244 },
  dhLantern: { f: 0xff7a4a, noCast: true, light: true },
  dhSignWhite: { c: 0xfaf6ec, tint: 0x8a83a8 },
  dhAwning: { c: 0x3a8a6a, tint: 0x24485a },
  dhAwningStripe: { c: 0xf2ece0, tint: 0x8a83a8 },
  dhLaundry: { c: 0xf6f2ea, tint: 0x8a83a8, noCast: true },
  dhLaundryBlue: { c: 0x7aa8d8, tint: 0x3c4c7a, noCast: true },
  dhLaundryPink: { c: 0xf0a0b0, tint: 0x7a4a6a, noCast: true },
  dhPole: { c: 0x8c847a, tint: 0x4a4660 },
  dhWire: { c: 0x2c2a33, tint: 0x1c1a24 },
  dhPlant: { c: 0x4e9a5a, tint: 0x2c4a5a },
  dhPlantDark: { c: 0x2f6e48, tint: 0x203a48 },
  dhSakura: { c: 0xf6b8c8, tint: 0x8a5a7a },
  dhWisteria: { c: 0x9a78d8, tint: 0x4a3a86 },
  dhWisteriaPale: { c: 0xc8b0f0, tint: 0x6a5a9a },
  dhBamboo: { c: 0x8ab24e, tint: 0x3e5a4a },
  dhBambooPale: { c: 0xc2c46a, tint: 0x5c6050 },
  dhBambooLeaf: { c: 0x7cb84a, tint: 0x34564a },
  dhTorii: { c: 0xd8452e, tint: 0x6a2c44 },
  dhVending: { c: 0xe8e4dc, tint: 0x8a83a8 },
  dhRed: { c: 0xd23c3a, tint: 0x6a3456 },
  /* THE RIDGE: rock, dirt, pine, timber */
  dhRock: { c: 0xb4604a, tint: 0x5a3048 },
  dhRockDark: { c: 0x84443a, tint: 0x40263c },
  dhRockGrey: { c: 0x9a8e86, tint: 0x524a62 },
  /* limestone and granite cut white, for the blocks set along a berm */
  dhRockWhite: { c: 0xe2ddd0, tint: 0x8c86a4 },
  dhDirt: { c: 0xc89a62, tint: 0x6a4a4e, noCast: true },
  dhDirtDark: { c: 0x9a6c44, tint: 0x4e3444 },
  /* where the tyres run and where the loose stuff they throw has landed */
  dhDirtLine: { c: 0xa87a4a, tint: 0x5a3e48, noCast: true },
  dhDirtLoose: { c: 0xd8b07a, tint: 0x745458, noCast: true },
  dhGrass: { c: 0x8aa65a, tint: 0x3e5250 },
  dhGrassDry: { c: 0xb8b06a, tint: 0x5c5650 },
  dhNeedles: { c: 0x7a6a4a, tint: 0x40344a },
  dhPine: { c: 0x3a7050, tint: 0x24404e },
  dhPineDeep: { c: 0x2a5a46, tint: 0x1c3646 },
  dhPineLight: { c: 0x5a9254, tint: 0x30524e },
  dhLarch: { c: 0xe0a83c, tint: 0x7a4a48 },
  dhLarchDeep: { c: 0xc07e34, tint: 0x643c48 },
  dhBark: { c: 0x5a3e34, tint: 0x342640 },
  dhTimber: { c: 0xc89a64, tint: WARM },
  dhTimberDark: { c: 0x8a6440, tint: 0x4a3444 },
  /* THE REAL COASTS (../maps/surf/): palms, jungle, gum and hedge */
  dhPalm: { c: 0x6fae4c, tint: 0x2e5a58 },
  dhPalmDeep: { c: 0x3f8250, tint: 0x20444e },
  dhPalmTrunk: { c: 0xb09a7c, tint: 0x5c4c60 },
  dhJungle: { c: 0x3f8a54, tint: 0x20484e },
  dhJungleLit: { c: 0x74b058, tint: 0x34605a },
  dhJungleDeep: { c: 0x2b6648, tint: 0x183a46 },
  dhGorse: { c: 0xb6a438, tint: 0x3a4a3a },
  dhGum: { c: 0x6d8a5c, tint: 0x36505a },
  dhGumDeep: { c: 0x4a6a52, tint: 0x283e4e },
  dhGumTrunk: { c: 0xd8cdb8, tint: 0x7a7290 },
  dhSlate: { c: 0x5a6070, tint: 0x343650 },
  dhRoofRed: { c: 0xb8483a, tint: 0x5a2a44 },
  dhRoofTin: { c: 0xb4bcc4, tint: 0x5e6480 },
  dhRoofGreen: { c: 0x4f7f6a, tint: 0x2a4454 },
  dhSiding: { c: 0xdcd2bc, tint: 0x746c88 },
  dhSidingBlue: { c: 0x8fb0c4, tint: 0x465a7c },
  dhBasalt: { c: 0x4c4850, tint: 0x2a2638 },
  /* the golden rock under an old fort, and what has fallen off it */
  dhRockSand: { c: 0xd2a56c, tint: 0x6a4c5e },
  dhSandstone: { c: 0xc4a87e, tint: 0x5c4a5e },
  /* and who is on them, who are not all the one colour */
  dhSkinTan: { c: 0xc88a5c, tint: 0x6e4258 },
  dhSkinDark: { c: 0x8a5638, tint: 0x44283c },
  /* beds of mudstone, wet at the foot and iron stained above, and the weed
   * that hangs off the edge of it */
  dhShale: { c: 0x6b6764, tint: 0x33304a },
  dhShaleDeep: { c: 0x474549, tint: 0x232136 },
  dhShaleTan: { c: 0x9d8a6c, tint: 0x4e4052 },
  dhShalePale: { c: 0xb3aa9a, tint: 0x5e5870 },
  dhKelp: { c: 0x5f4e24, tint: 0x2e2430 },
  dhPool: { c: 0x7f9ba6, tint: 0x3c4c66, noCast: true },
  /* a soft tan cliff that is coming down a handful at a time: its face, where
   * it is fresh, the soil on top of it and what is always damp */
  dhCliffTan: { c: 0xbb9d75, tint: 0x64485a },
  dhCliffPale: { c: 0xd6c4a2, tint: 0x7a6070 },
  dhCliffSoil: { c: 0x98704c, tint: 0x54364a },
  dhCliffDeep: { c: 0x86705a, tint: 0x40324a },
  /* THE RACE: tape, flags, banners, nets, kit */
  dhTape: { c: 0xf0e8d8, tint: 0x8a83a8, noCast: true },
  dhTapeRed: { c: 0xe0383a, tint: 0x6a3456, noCast: true },
  dhBanner: { c: 0x1e2a4a, tint: 0x141a30 },
  dhBannerYellow: { c: 0xf2c43a, tint: 0x806048 },
  dhNet: { c: 0x2e6aa8, tint: 0x1e3a66 },
  dhTent: { c: 0xf2f0ea, tint: 0x8a83a8 },
  dhTentRed: { c: 0xd84a3a, tint: 0x6a3450 },
  dhMetal: { c: 0xa8aab4, tint: 0x5c5c78 },
  dhIron: { c: 0x36343e, tint: 0x22202e },
  dhSkin: { c: 0xeec6a4, tint: 0x8a5e6e },
  dhOrange: { c: 0xf07a2a, tint: 0x6e3a40 },
  dhNavy: { c: 0x26346a, tint: 0x161e40 },
  dhTeal: { c: 0x2aa49a, tint: 0x1c4a5a },
  dhYellow: { c: 0xf4cc3a, tint: 0x806048 },
  dhWhite: { c: 0xfbf9f4, tint: 0x8a83a8 },
  dhLime: { c: 0x9ad43a, tint: 0x4a6a3a },
  dhPurple: { c: 0x7a4ab8, tint: 0x3e2c6a },
};

/* Two bands, as the North Pole's and the Squadding Quads maps' are. */
for (const spec of Object.values(MATERIALS)) {
  if (spec.c !== undefined) {
    spec.bands = 2;
  }
}
