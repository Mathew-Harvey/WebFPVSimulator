/*
 * hatsuhi.js: the colours of Hatsuhi Shrine (src/maps/hatsuhi/), the New
 * Year map of January 2027. A family with no assets, as ./squad.js is:
 * every colour the kit draws has to be in the kit's table, so this is the
 * map's share of it. The snow, the firs and the ice are the North Pole
 * Workshop's own (./northpole.js), so the two winter maps lie under the
 * same snow.
 *
 * A mountain shrine on the first morning of the year: torii in vermilion
 * with black caps, white plaster between dark timber, cypress bark and
 * green copper roofs under snow, grey ishigaki walls, a straw rope, paper
 * lanterns lit before sunrise, stalls in red and white, and kites.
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
  /* the torii and the shrine's lacquer: vermilion, its shade, black caps */
  hsVermilion: { c: 0xe2492a, tint: 0x6a3456 },
  hsVermilionDark: { c: 0xb63a22, tint: 0x5a2c4a },
  hsBlack: { c: 0x2c2832, tint: 0x1c1a24 },
  /* the halls: plaster, timber, and the roofs of cypress bark and copper */
  hsPlaster: { c: 0xf4efe4, tint: T },
  hsTimber: { c: 0x8a5a3c, tint: WARM },
  hsTimberDark: { c: 0x5c3c2c, tint: 0x3a2c40 },
  hsBark: { c: 0x74503e, tint: 0x46303e },
  hsCopper: { c: 0x5c9a8a, tint: 0x2e5260 },
  hsTile: { c: 0x4c5262, tint: 0x2c2e40 },
  /* stone: the walls, the lanterns, the steps, the paving */
  hsStone: { c: 0xb8b2aa, tint: 0x6a6684 },
  hsStoneDark: { c: 0x8c8682, tint: 0x4e4a66 },
  hsWall: { c: 0xa69c90, tint: 0x5e5874 },
  hsRock: { c: 0x7c7680, tint: 0x46425c },
  hsPaving: { c: 0xa29e9c, tint: 0x5c5a7c, noCast: true },
  /* the rope, the paper, the gold and the bell's bronze */
  hsStraw: { c: 0xe2c784, tint: 0x8a6a5a },
  hsPaper: { c: 0xfbf8f0, tint: 0x9a94b8 },
  hsGold: { c: 0xe8b83c, tint: 0x806048 },
  hsBronze: { c: 0x4e6a62, tint: 0x2c3a44 },
  /* New Year's pine and bamboo */
  hsBamboo: { c: 0x6aa04a, tint: 0x2e5040 },
  hsPine: { c: 0x2f6a4a, tint: 0x203a44 },
  /* lanterns lit before sunrise: unlit material, so they glow */
  hsLantern: { f: 0xffd08a, noCast: true, light: true },
  hsLanternRed: { f: 0xff6a4a, noCast: true, light: true },
  /* the stalls: red and white cloth, the noren's indigo, the counters */
  hsRed: { c: 0xd8343a, tint: 0x6a3456 },
  hsWhite: { c: 0xfbf9f4, tint: 0x8a83a8 },
  hsIndigo: { c: 0x2f4a7a, tint: 0x22284a },
  hsEma: { c: 0xe8c890, tint: WARM },
  /* kites */
  hsKiteRed: { c: 0xe0383e, tint: 0x6a3456 },
  hsKiteBlue: { c: 0x3a6ab8, tint: 0x2f3966 },
  hsKiteYellow: { c: 0xf2c63a, tint: 0x8a6a4a },
  /* the hill's snow, a step cooler than the flat, so the slope reads */
  hsSnowHill: { c: 0xe9ebf4, tint: 0x8a92c6 },
  /* the town's houses */
  hsHouse: { c: 0xe8dcc6, tint: T },
  hsHouseWood: { c: 0x6e4c3a, tint: 0x44303e },
};

/* TWO BANDS, as the North Pole's (./northpole.js): light or shade and the
 * pen between. */
for (const spec of Object.values(MATERIALS)) {
  if (spec.c !== undefined) {
    spec.bands = 2;
  }
}
