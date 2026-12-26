/*
 * build-cost.js: how long each map takes to build, measured.
 *
 * It is its own file for one reason: src/boot.js needs the number BEFORE it
 * imports anything else, so the loading screen's stage weights are right from
 * the first frame, and importing src/maps/registry.js there would be fine
 * today and a trap tomorrow. The registry's whole job is to hold the
 * loader thunks, and the day somebody turns one of those dynamic imports into
 * a static one the city's 59 file graph would arrive at boot for every
 * player, which is exactly what deliverable 4 forbids. A file with two
 * numbers in it cannot do that.
 *
 * Measured on this container at 1280 by 720 across three runs. The city's
 * world build was 7554, 7646 and 8782 ms; the field's 2886 and 3042. These
 * are weights for a progress bar, so the spread does not matter much, but
 * replace them with a re-measurement rather than a guess.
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

export const MAP_BUILD_MS = {
  field: 2964,
  /* The same world as the field, with a designed course in place of the
   * built in one. A ten gate track builds a little faster than fourteen
   * stations, and the terrain, grass and scenery, which are most of the
   * cost, are identical. Close enough to the field's figure that giving it
   * its own would be pretending to a precision the loading bar does not
   * have. */
  custom: 2964,
  city: 7994,
  /* Your map, measured on the starter yard (src/maps/built/starter.js, 47
   * placed assets) at 1280 by 720 on High, as the loading screen's world
   * stage: 1305, 1565 and 1190 ms, and 1209 on Low. A pilot's own map is
   * as heavy as what they put on it, so this is the weight of a full yard
   * rather than a promise about every map. */
  built: 1353,
  /* Nick Burns' house (src/maps/house/), the built map's pipeline with the
   * house as one structure of its own, measured at 1280 by 720 on High as
   * the loading screen's world stage: 1616, 1569 and 1824 ms. The starter
   * yard, loaded between them on the same container, took 3447, 3290 and
   * 3563, so this container ran slower than the day `built` was measured,
   * and the house builds in about half the yard's time. */
  house: 1670,
  /* Heads' house (src/maps/heads/), the same pipeline, measured on
   * 2026-10-20 at 1280 by 720 on High as the loading screen's world stage:
   * 1772 ms, with Nick's house at 1668 on the same container that hour. */
  heads: 1770,
  /* Joshua Bardwell's house (src/maps/bardwell/), the same pipeline,
   * measured on 2026-10-21 the same way: 1341 ms in headless Chromium.
   * Rebuilt that day from the Workshop layout, with two hundred loblolly
   * and broad trees, and measured again: 2947, 1138 and 2481 ms, Nick's
   * house 1092 and 1121 between them in the same session. */
  bardwell: 2189,
  /* Thomas More's Shop (src/maps/warehouse/), the same pipeline. An
   * estimate from Heads' house, which has the same call count and a quarter
   * more parts; measured by node scripts/shots.js when it is next run on a
   * quiet container. */
  warehouse: 1700,
  /* The 90%er goat herding map (src/maps/goats/): Heads' house and the
   * neighbourhood round it. An estimate until it is measured, below. */
  goats: 3800,
  /* Sunnyfield (src/maps/sunny/), the same pipeline, measured on
   * 2026-10-28 at 1280 by 720 on High as the loading screen's world stage:
   * 4054, 3899 and 4067 ms, with Bardwell's house at 3920 between them on
   * the same container, so it builds in about Bardwell's time. Scaled to
   * Bardwell's figure here, as this container ran slower than the day that
   * was measured. */
  sunny: 2240,
  /* Hamakaze Works (src/maps/factory/), the same pipeline as Sunnyfield.
   * An estimate at Sunnyfield's figure until it is measured. */
  factory: 2240,
  /* Drift Matsuri (src/maps/drift/): a plot of trees and a festival round a
   * drift course. An estimate until it is measured. */
  drift: 2600,

  /* Tsukimi Danchi (src/maps/haikyo/): an abandoned estate and the four
   * streets round it, the same pipeline. An estimate from Sunnyfield until
   * it is measured. */
  haikyo: 2400,
  /* Quad Ball (src/maps/ball/): a plain arena, a few dozen boxes. An
   * estimate until it is measured. */
  ball: 900,
  /* Ridgeline MX (src/maps/moto/): a plot of trees, a track of mounds and
   * berms and ten bikes. An estimate until it is measured. */
  moto: 2400,
  /* Hinode Park (src/maps/park/): Sunnyfield's pipeline on a smaller plot
   * with fewer parts. An estimate until it is measured. */
  park: 1900,
  /* Yumeboshi Land (src/maps/yume/): the pipeline on a theme park's
   * plot, the coaster's tubes and the rides. An estimate until it is
   * measured. */
  yume: 2600,
  /* Ekimae Drift (src/maps/ekimae/): a city of the town's buildings round
   * a street course. An estimate until it is measured. */
  ekimae: 3600,
  /* Hyoura Island (src/maps/arctic/): an island of cliffs, sea ice and a
   * fishing hamlet. An estimate until it is measured. */
  arctic: 2600,
  /* The North Pole Workshop (src/maps/northpole/): the toy hall, the
   * village and a few hundred firs. An estimate until it is measured. */
  northpole: 2600,
  /* Squadding Quads' bando and tree field: mock ups, estimates. */
  sqbando: 2600,
  /* a guess, to be measured: 1.4 s of plan in Node and the bake */
  earth: 5200,
  /* anywhere else on Earth (src/maps/earth/anywhere.js) */
  place: 5200,
  sqtrees: 2600,
  /* The downhill courses (src/maps/downhill/): a hill of some forty
   * thousand triangles, the course's slab and its place. Estimates until
   * they are measured. */
  dhsteps: 2600,
  dhridge: 2600,
  /* and the ones copied from real ones: a kilometre of mountain each */
  dhstein: 4200,
  dhboreal: 5300,
  dhkaiser: 5000,
  dhedel: 5000,
  dhloup: 4800,
  dhours: 4900,
  dhrenard: 5100,
  dhhollow: 4900,
  /* Ryujin Point (src/maps/surf/): a headland, a bay and the sea. An
   * estimate until it is measured. */
  surf: 2600,
  /* and the real ones, on the same terms */
  surfcannon: 3000,
  surfbank: 2200,
  surfforte: 3000,
  surffog: 3000,
  surfniho: 3000,
  surfbanshee: 3000,
  surfmotu: 3000,
  surfstair: 3000,
  /* Ryusei Ring (src/maps/gtring/): a circuit of 2.6 km and its hill. An
   * estimate until it is measured. */
  gtring: 3200,
  /* and the eight real ones, on the same terms */
  gteifel: 4200,
  gtparco: 3400,
  gtardennes: 3600,
  gteifelgp: 3200,
  gtreiho: 3400,
  gtmount: 3600,
  gtridge: 3200,
  gtnuit: 4000,
  /* and the drift places of the same machine (src/maps/gtring/venues.js) */
  drkiri: 2600,
  drhoshi: 2200,
  drtoge: 4200,
  drbowl: 2600,
  drfuta: 3400,
  drmomi: 3600,
  drharbor: 3800,
  drclay: 3800,
  /* Kazesuna Dunes (src/maps/dunes/): a kilometre of sand on a 4 m grid,
   * two hundred and thirty pines and the coast's buildings. An estimate
   * until it is measured. */
  dunes: 2600,
  /* Kamome Wharf (src/maps/dock/): a container terminal at night, three
   * blocks of stacks, three cranes, a ship. An estimate until it is
   * measured. */
  dock: 2600,
  /* Raicho Ridge (src/maps/alps/): its own ground, a forest, the hut, the
   * ropeway and the dam. An estimate until it is measured. */
  alps: 3600,
  /* Kumoi Towers (src/maps/towers/): Sunnyfield's pipeline on a bigger
   * plot, measured headless when it was built. */
  towers: 3000,
  /* Bakuon Dome (src/maps/dome/): a hall of a few thousand boxes and
   * capsules, its streets and four trucks. An estimate until it is
   * measured. */
  dome: 2400,
  /* Shiokaze Point (src/maps/shiokaze/): the island, five hotel blocks and
   * the streets behind them. An estimate until it is measured. */
  shiokaze: 2400,
  /* Kodama Onsen (src/maps/cedar/): three thousand cedars, an inn and a
   * shrine. An estimate until it is measured. */
  cedar: 3000,
  /* Momiji Pass (src/maps/touge/): a mountain of ground, a forest and a
   * loop of road. An estimate until it is measured. */
  touge: 3000,
  /* Hoshino Shoji (src/maps/office/), the warehouse's pipeline with three
   * floors of furniture. An estimate until it is measured. */
  office: 2400,
  /* Kazahana Plain (src/maps/kaza/): Sunnyfield's pipeline over a plot
   * four times its size. An estimate until it is measured. */
  kaza: 2800,
  /* Kirigaoka Sanatorium (src/maps/sana/): Sunnyfield's pipeline and
   * frame on a smaller site. An estimate until it is measured. */
  sana: 2000,
  /* Tanada RX (src/maps/rally/): a circuit, a hillside of terraces, a
   * paddock and six cars. An estimate until it is measured. */
  rally: 2800,
  /* Shiroyama FMX (src/maps/fmx/), the same pipeline: 2.8 s on Low and
   * 3.6 s on High, headless, measured 31 October 2026. */
  fmx: 3200,
  /* Kazami Airfield (src/maps/airfield/): a valley of terraces and cedars,
   * the hangar and the field. An estimate until it is measured. */
  airfield: 2600,
  /* Hotaru Valley (src/maps/hotaru/): the land grid, two thousand trees
   * and a village, a castle and a harbour. An estimate until it is
   * measured. */
  hotaru: 2800,
  /* Tonbo Fest (src/maps/fest/): the levee, the railway and the festival
   * on a river ground. An estimate until it is measured. */
  fest: 2600,
  /* Hayate Circuit (src/maps/hayate/): a circuit, its pits, stands and
   * park, and a few hundred trees. An estimate until it is measured. */
  hayate: 3000,
  /* Hanabi Sound (src/maps/concert/): the stage, the desk, the towers, the
   * wheel and a crowd of instances. An estimate until it is measured. */
  concert: 2400,
  /* Midori Gakuen (src/maps/school/): a closed two floor school of boxes in
   * one chunk, a few thousand parts. An estimate from Thomas More's Shop,
   * which has about as many, until it is measured. */
  school: 1600,
};
