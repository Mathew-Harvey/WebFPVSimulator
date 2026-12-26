/*
 * registry.js: the maps, and the only place any of them is named.
 *
 * THE LOADERS ARE DYNAMIC IMPORTS AND THAT IS THE POINT. The freestyle city
 * is 59 vendored source files, about nineteen thousand meshes and a few
 * hundred Canvas2D textures. A player who only ever flies a track must
 * not pay for any of it: no module fetch, no geometry, no texture generation,
 * no render target. A static import at the top of main.js would fetch the
 * whole graph at boot, so the import lives inside the loader thunk and
 * nothing calls that thunk until a map is chosen. tests/lib/checks.js
 * measures that, by recording every request the page makes with a track
 * selected and asserting none of them is under src/maps/city.
 *
 * There used to be four freestyle worlds. Industrial bando, Municipal baths
 * and Bardwell's yard were removed on 2026-08-30 on the owner's ask, so
 * Freestyle offered the town and nothing else. They are in the history at
 * 974f4ce if they are ever wanted back; what is not in the history is the
 * time a player spends deciding between four things when they wanted one.
 *
 * THAT DECISION IS REVERSED FOR ONE WORLD, on the owner's ask of 24 September
 * 2026 (FREESTYLE-MAPS-PLAN.md, section 6): Freestyle offers the town and
 * Your map, the freestyle map the pilot built in the track builder, or the
 * starter yard until they have built one. Two worlds is a choice worth a
 * card each; it is not the four that were removed.
 *
 * The track world is loaded the same way, for symmetry and because the loading
 * screen then has one shape to report. It is loaded at boot because the title
 * screen has a world behind it.
 *
 * `poster` is the still the world card shows while its clip is being made.
 * A first visit to Freestyle used to be four dark rectangles with the word
 * "loading" on them for the best part of a minute, which is the worst
 * possible moment to tell somebody nothing about the place they are choosing.
 * The file is generated: `npm run gen:posters`, see scripts/posters.js, which
 * also holds the camera each one is taken from. A map with no poster falls
 * back to the rectangle, so the field is optional rather than load bearing.
 *
 * This file is part of WebFPVSimulator.
 *
 * WebFPVSimulator is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or (at
 * your option) any later version.
 *
 * WebFPVSimulator is distributed in the hope that it will be useful, but
 * WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU
 * General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with WebFPVSimulator. If not, see <https://www.gnu.org/licenses/>.
 */

import { MAP_BUILD_MS } from './build-cost.js';
import { TRACKS_UNLOCKED } from '../steam/edition.js';

/* ?at=lat,lon&place=name, and &look=lat,lon for what to face, or null. */
export function askedFor(search) {
  const q = new URLSearchParams(search || '');
  const [lat, lon] = (q.get('at') || '').split(',').map(Number);
  if (!q.get('at') || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 84 || Math.abs(lon) > 180) {
    return null;
  }
  const look = (q.get('look') || '').split(',').map(Number);
  return { lat, lon, look: look.length === 2 && look.every(Number.isFinite) ? look : null, name: (q.get('place') || 'Somewhere on Earth').slice(0, 60) };
}

/* The place this page was opened at, from the globe (src/world/page.js), or
 * null. It is the page's for as long as the page is up. */
export const PLACE = (() => {
  const search = globalThis.location ? globalThis.location.search : '';
  return new URLSearchParams(search || '').get('map') === 'place' ? askedFor(search) : null;
})();

export const MAPS = [
  {
    id: 'custom',
    name: 'Track',
    mode: 'race',
    note: 'A track from the board, or one you built. Opening the sim loads the most flown track.',
    buildMs: MAP_BUILD_MS.custom,
    load: () => import('./custom.js'),
  },
  {
    id: 'city',
    name: 'The town',
    mode: 'freestyle',
    note: 'A whole town. No gates, no lap, no clock. Roofs, alleys, a level crossing, and a works road out to a derelict factory and the municipal pool.',
    buildMs: MAP_BUILD_MS.city,
    poster: 'assets/posters/city.jpg',
    load: () => import('./city/index.js'),
  },
  {
    id: 'built',
    name: 'Your map',
    mode: 'freestyle',
    note: 'A freestyle map you built in the builder, or Hibari Yard, the starter yard, until you have built one.',
    buildMs: MAP_BUILD_MS.built,
    load: () => import('./built/index.js'),
  },
  /*
   * NICK BURNS' HOUSE, on the owner's ask of 17 October 2026, with Nick's
   * permission: his house, its yard and its end of the street at three and
   * a half times life size (S in src/maps/house/house.js), so a five inch
   * flies it the way a whoop flies a real house. A fixed world like the
   * town, built by the built map's pipeline, and like Your map off the
   * board: the board keeps no runs for it, so nothing flown here is posted.
   */
  {
    id: 'house',
    name: "Nick Burns' house",
    mode: 'freestyle',
    note: "Nick Burns' house, flown on a whoop: every room, the stairs, the garage, the pergola, the pool and the street.",
    buildMs: MAP_BUILD_MS.house,
    /*
     * BUILT 3.5 TIMES LIFE SIZE (S in src/maps/house/house.js), and that is
     * all this map says about scale. `mapScale` is what the world scale seam
     * reads (worldScaleFor in configs/airframes.js): the whoop, whose home is
     * a room MICRO_SCALE times life size, flies it at exactly 1, the flight
     * the owner called great, and a five inch flies it at 1 / 3.5, a real
     * five inch in a real house. The HUD reads the same number, so either
     * prints its own speed and height (hudLifeScale in src/main.js).
     *
     * Until the quad picker (2026-10-28) this map carried two stand-ins for
     * that: `craftModel`, which drew the whoop over a five inch's plant, and
     * `hudScale`, which divided the OSD by S whatever was seated. Both were
     * a five inch dressed as a whoop, which is the "whoop sized five inch"
     * of bug-3261ce67, and both are gone.
     *
     * `craft` is the aircraft this world is BUILT FOR: the one the picker
     * recommends and seats first. It no longer keeps the other off the map:
     * the owner's pick of 2026-10-28, a five inch here as a "Tight!" option.
     */
    craft: 'whoop65',
    mapScale: 3.5,
    load: () => import('./house/index.js'),
  },
  /*
   * HEADS' HOUSE, on the owner's ask of 20 October 2026: the house and yard
   * of Heads of Infinity Loops, rebuilt from stills of their videos, at Nick
   * Burns' house's scale and flown the same way, as the whoop. Built by the
   * same pipeline (src/maps/heads/) and, like the house, off the board.
   */
  {
    id: 'heads',
    name: "Heads' house",
    mode: 'freestyle',
    note: "Heads' house from Infinity Loops, flown on a whoop: the garage, the basement, the stairs, every room, the yard and the corner.",
    buildMs: MAP_BUILD_MS.heads,
    /* 3.5 times life size, as Nick's house: see there. */
    craft: 'whoop65',
    mapScale: 3.5,
    load: () => import('./heads/index.js'),
  },
  /*
   * JOSHUA BARDWELL'S HOUSE, on the owner's ask of 21 October 2026: the
   * house and yard of Joshua Bardwell, outside only, at life size and
   * flown on the five inch, "no need to blow it up to make it feel like a
   * whoop map". Rebuilt the same day from a layout of it the owner
   * sent, when the first build from stills
   * was wrong. Built by the same pipeline (src/maps/bardwell/) and, like
   * the houses, off the board.
   */
  {
    id: 'bardwell',
    name: "Joshua Bardwell's house",
    mode: 'freestyle',
    note: "Joshua Bardwell's house, flown on a five inch: the brick house and its porch, the woodshed, the pen, the drive, the field's cages and the race's gates through all of it, over the ridge and back.",
    buildMs: MAP_BUILD_MS.bardwell,
    /* The yard track out the back (src/maps/yardtrack/) is the whoop's, so
     * the whoop may be flown here too: a five inch that lands in its zone
     * is offered the swap (src/main.js), the owner's ask of 2026-10-24.
     * Choosing the map still seats the five inch. */
    whoopYard: true,
    load: () => import('./bardwell/index.js'),
  },
  /*
   * THOMAS MORE'S WAREHOUSE, on the owner's ask of 27 October 2026: the
   * exhibit builders' shop and store Thomas More flies, rebuilt from the
   * frames of his own whoop flight through it, at the houses' scale and
   * flown the same way, as the whoop. Built by the same pipeline
   * (src/maps/warehouse/) and, like the houses, off the board.
   */
  {
    id: 'warehouse',
    name: "Thomas More's Shop",
    mode: 'freestyle',
    note: "Thomas More's Shop, flown on a whoop: the dock doors, the crate aisle to the white office, the Barani Doorway under the veneer rolls, the workshop, the paint shop and the machine room.",
    buildMs: MAP_BUILD_MS.warehouse,
    /* 3.5 times life size, as Nick's house: see there. */
    craft: 'whoop65',
    mapScale: 3.5,
    load: () => import('./warehouse/index.js'),
  },
  /*
   * 90%ER GOAT HERDING, on the owner's ask of 28 October 2026: Heads' house,
   * exactly as Heads' house has it, in a whole neighbourhood made up round
   * it, and a goat for every 90%er's sticker roaming it, to be herded into
   * Heads' open garage. Built by Heads' house's pipeline (src/maps/goats/)
   * and flown the same way, as the whoop; off the board like the houses.
   */
  {
    id: 'goats',
    name: '90%er goat herding',
    mode: 'freestyle',
    note: "Heads' whole neighbourhood, flown on a whoop, with a goat for every 90%er roaming it. Fly low to herd them, and get every goat into Heads' open garage.",
    buildMs: MAP_BUILD_MS.goats,
    /* 3.5 times life size, as Heads' house: the whoop recommended, the
     * five inch a Tight! choice on the quad picker. */
    craft: 'whoop65',
    mapScale: 3.5,
    load: () => import('./goats/index.js'),
  },
  /*
   * SUNNYFIELD, on the owner's ask of 28 October 2026 ("make a springfield
   * map", then "build it, it should be of the same detail and polish as
   * the japanese town"): a sunny cartoon American town of our own, life
   * size and flown on the five inch, with the gags a town like that has
   * and nobody's characters, names or pictures (src/maps/sunny/). Built by
   * the same pipeline and, like the houses, off the board.
   */
  {
    id: 'sunny',
    name: 'Sunnyfield',
    mode: 'freestyle',
    note: 'Sunnyfield, flown on a five inch: Main Street, the giant donut, the clock tower, the gorge, the power plant and its cooling towers, the hill with the big house, the dump, the water tower and the skate park.',
    buildMs: MAP_BUILD_MS.sunny,
    load: () => import('./sunny/index.js'),
  },
  /*
   * DRIFT MATSURI, on the owner's ask of 28 October 2026: a drift circuit
   * at a spring festival under the cherry blossom, after Ebisu's Minami
   * course, with drift cars battling round it in tandem, and a mini game
   * where the pilot is the camera and every take is judged on the footage
   * (src/maps/drift/, src/game/film.js). Built by the built map's pipeline
   * and flown on the five inch at life size; off the board like the houses.
   */
  {
    id: 'drift',
    name: 'Drift Matsuri',
    mode: 'freestyle',
    note: 'A drift festival under the cherry blossom. Tandem battles run the track all day: you are the camera. Chase the cars, keep them in the middle of the shot, get both in frame, and land the money shot at the clipping zones.',
    buildMs: MAP_BUILD_MS.drift,
    load: () => import('./drift/index.js'),
  },
  /*
   * QUAD BALL, on the owner's ask of 29 October 2026: "rocket league but
   * with quads". One arena, two goals, a big ball (src/maps/ball/,
   * src/game/quadball.js). Built by the built map's pipeline and flown on
   * the five inch at life size; off the board like the houses.
   */
  {
    id: 'ball',
    name: 'Quad Ball',
    mode: 'freestyle',
    note: 'A floodlit arena with a goal at each end and a ball the size of a car. Push it into the other goal.',
    buildMs: MAP_BUILD_MS.ball,
    load: () => import('./ball/index.js'),
  },
  /*
   * MIDORI GAKUEN, on the owner's ask of 8 November 2026: the map of the
   * Infected mini game ("small map for sure, low ceilings with tight
   * corridors ... lots of chances for paths to cross"), an original two
   * floor school in the manga look, at the houses' scale and flown, by the
   * owner's word, on whoops only (src/maps/school/, src/game/infected.js).
   * Built by the built map's pipeline; off the board like the houses, and
   * out of Freestyle like the other mini games' maps.
   */
  {
    id: 'school',
    name: 'Midori Gakuen',
    mode: 'freestyle',
    note: 'A school after hours, flown on a whoop: the hallway, the classrooms, the science lab and its glass tank, the library, the vents and the book lift. Where Infected is played.',
    buildMs: MAP_BUILD_MS.school,
    /* 3.5 times life size, as Nick's house: see there. Whoops only, the
     * owner's word, so the quad picker is not asked (ui.js pickerAction). */
    craft: 'whoop65',
    craftOnly: true,
    mapScale: 3.5,
    load: () => import('./school/index.js'),
  },
  /*
   * RIDGELINE MX, on the owner's ask of 29 October 2026 ("motor cross cam
   * chase, the bikes should rip, rail, whip and just look like IRL, all
   * single and multi player"): a motocross track on a ridge, with a pack of
   * bikes racing it, and the mini game of Drift Matsuri, the pilot the
   * camera (src/maps/moto/, src/game/film.js). Built by the built map's
   * pipeline and flown on the five inch at life size; off the board like
   * the houses.
   */
  {
    id: 'moto',
    name: 'Ridgeline MX',
    mode: 'freestyle',
    note: 'A motocross track on a ridge. Ten bikes rip it: berms, whoops, tabletops and doubles, tails out and whips off every lip. You are the camera. Chase the pack, keep a rider in the middle of the shot, and catch the whips.',
    buildMs: MAP_BUILD_MS.moto,
    load: () => import('./moto/index.js'),
  },
  /*
   * SAKAMICHI STEPS and RAIJIN RIDGE, the downhill bike mini game, on the
   * owner's ask of 22 December 2026 ("2 maps - urban downhill and
   * hardline. your job is to chase and film the riders with quads... or...
   * you can ride and be filmed"): a hillside harbour town and a red rock
   * ridge, each with its riders coming down one after another
   * (src/maps/downhill/). Built on the North Pole's pipeline and pen; off
   * the board like Ridgeline MX.
   */
  {
    id: 'dhsteps',
    name: 'Sakamichi Steps',
    mode: 'freestyle',
    note: 'A downhill bike run through a hillside harbour town. Riders drop from the shrine, rattle down the stone stairs, squeeze the washing alley, gap the tram street, drop off the bathhouse roof and clear the canal. Chase them down and film it.',
    buildMs: MAP_BUILD_MS.dhsteps,
    load: () => import('./downhill/steps.js'),
  },
  {
    id: 'dhridge',
    name: 'Raijin Ridge',
    mode: 'freestyle',
    steamOnly: true,
    note: 'A big mountain downhill line down a red rock ridge. Riders drop off the summit, down the slab, off the timber step down, over the fire road and the canyon, off the cliff and into the arena. Follow them down and film the big hits.',
    buildMs: MAP_BUILD_MS.dhridge,
    load: () => import('./downhill/ridge.js'),
  },
  /*
   * THE EIGHT DOWNHILL TRACKS COPIED FROM REAL ONES (src/maps/downhill/real/),
   * the owner, 2026-12-23: "at least 8 famous tracks" and "make them perfect
   * copies of existing famous tracks". Each is that place's own ground, from
   * open surveys (NOTICE), under a name of ours.
   */
  {
    id: 'dhstein',
    name: 'Steinbock',
    mode: 'freestyle',
    steamOnly: true,
    note: 'A Swiss mountain from the pasture to the gondola station. Stones, four hairpins, a timber step up, a wood full of roots, the big table, a road gap and two bridges.',
    buildMs: MAP_BUILD_MS.dhstein,
    load: () => import('./downhill/dhstein.js'),
  },
  {
    id: 'dhboreal',
    name: 'Mont Boréal',
    mode: 'freestyle',
    steamOnly: true,
    note: 'A French Canadian mountain above a wide river, all of it: summit slabs, a sunken straight, forest turns, the open ski run, a rock garden and a last drop to the lifts.',
    buildMs: MAP_BUILD_MS.dhboreal,
    load: () => import('./downhill/dhboreal.js'),
  },
  {
    id: 'dhkaiser',
    name: 'Kaiserhang',
    mode: 'freestyle',
    steamOnly: true,
    note: 'An Austrian ski mountain from the hut to the stadium. Steep dug turns, a drop on to the road, a wood that is all roots and switchbacks, and the piste flat out into the finish.',
    buildMs: MAP_BUILD_MS.dhkaiser,
    load: () => import('./downhill/dhkaiser.js'),
  },
  {
    id: 'dhedel',
    name: 'Edelweiss Park',
    mode: 'freestyle',
    steamOnly: true,
    note: 'An Austrian bike park: four tunnels, a motorway of jumps, a wooden wall ride, a steep black wood and a jump over the stream to finish.',
    buildMs: MAP_BUILD_MS.dhedel,
    load: () => import('./downhill/dhedel.js'),
  },
  {
    id: 'dhloup',
    name: 'Plan du Loup',
    mode: 'freestyle',
    steamOnly: true,
    note: 'The steepest there is. A Swiss forest that falls away under the front wheel, two staircases of roots, the scar of a landslide and a gap over the stream at the bottom.',
    buildMs: MAP_BUILD_MS.dhloup,
    load: () => import('./downhill/dhloup.js'),
  },
  {
    id: 'dhours',
    name: "Pic de l'Ours",
    mode: 'freestyle',
    steamOnly: true,
    note: 'A bare French peak with a funicular up the side. Rock from the first turn, a stone railway to ride under, two blind leaps, dark woods and a roof to jump off into the finish.',
    buildMs: MAP_BUILD_MS.dhours,
    load: () => import('./downhill/dhours.js'),
  },
  {
    id: 'dhrenard',
    name: 'Mont Renard',
    mode: 'freestyle',
    steamOnly: true,
    note: 'High pasture in the French Alps: a chute out of the start, a hop over the road, a sprint by the lake, off camber grass, steep woods and three jumps to the line.',
    buildMs: MAP_BUILD_MS.dhrenard,
    load: () => import('./downhill/dhrenard.js'),
  },
  {
    id: 'dhhollow',
    name: 'Timber Hollow',
    mode: 'freestyle',
    steamOnly: true,
    note: 'An Appalachian mountain with the resort on top and the lifts at the bottom. Big doubles, the longest road gap of the lot, a fan of bermed turns and the longest rock garden of them all.',
    buildMs: MAP_BUILD_MS.dhhollow,
    load: () => import('./downhill/dhhollow.js'),
  },
  /*
   * RYUJIN POINT, the big wave mini game, on the owner's ask of 22 December
   * 2026 ("make a big wave surfing mini game, where i can chase and film or
   * surf"): a headland with a swell peeling down it, surfers towed into it,
   * and a crowd on the cliff (src/maps/surf/). Built on the North Pole's
   * pipeline and pen; off the board like Ridgeline MX.
   */
  {
    id: 'surf',
    name: 'Ryujin Point',
    mode: 'freestyle',
    note: 'A headland where the winter swell comes in as tall as a temple. Surfers are towed in behind jet skis, drop down the face and disappear behind the lip. Chase them along the wave and through the barrel, or let go of the rope and surf it yourself.',
    buildMs: MAP_BUILD_MS.surf,
    load: () => import('./surf/index.js'),
  },
  /*
   * THE REAL BREAKS, the owner's "make them perfect copies of existing famous
   * tracks" of 23 December 2026: the coast, the reef and the wave of eight
   * places surfers know by sight, under names of our own (src/maps/surf/at/,
   * their ground in src/maps/surf/real/).
   */
  {
    id: 'surfcannon',
    name: 'Cannon Reef',
    mode: 'freestyle',
    steamOnly: true,
    note: 'The most famous barrel there is, breaking a stone\'s throw off a beach full of people. Fly in over the palms and the rooftops, or paddle out and get shot out of it.',
    buildMs: MAP_BUILD_MS.surfcannon,
    load: () => import('./surf/at/cannon.js'),
  },
  {
    id: 'surfbank',
    name: 'Hundred Mile Bank',
    mode: 'freestyle',
    steamOnly: true,
    note: 'A drowned mountain a day\'s run from any shore. There is nothing out here but the swell, a ship, a buoy and the longest wave you will ever chase.',
    buildMs: MAP_BUILD_MS.surfbank,
    load: () => import('./surf/at/bank.js'),
  },
  {
    id: 'surfforte',
    name: 'Forte Grande',
    mode: 'freestyle',
    steamOnly: true,
    note: 'The tallest wave of all, off a red lighthouse on an old fort with the whole town on the cliff. Chase the tow teams down the mountain, or drop in yourself.',
    buildMs: MAP_BUILD_MS.surfforte,
    load: () => import('./surf/at/forte.js'),
  },
  {
    id: 'surffog',
    name: 'Foghorn Ledge',
    mode: 'freestyle',
    steamOnly: true,
    note: 'Cold grey water and a ledge half a mile off a foggy headland. The drop comes first and it comes fast. Watch for the rocks on the inside.',
    buildMs: MAP_BUILD_MS.surffog,
    load: () => import('./surf/at/fog.js'),
  },
  {
    id: 'surfniho',
    name: 'Niho Nui',
    mode: 'freestyle',
    steamOnly: true,
    note: 'Below red cliffs and ploughed fields a ridge of old lava trips the winter swell. Fast, blue and blown up the face by the trade wind.',
    buildMs: MAP_BUILD_MS.surfniho,
    load: () => import('./surf/at/niho.js'),
  },
  {
    id: 'surfbanshee',
    name: 'Banshee Head',
    mode: 'freestyle',
    steamOnly: true,
    note: 'A green headland with stone walls to the edge, a flat topped mountain behind, and a winter storm folding over a slab at the foot of it.',
    buildMs: MAP_BUILD_MS.surfbanshee,
    load: () => import('./surf/at/banshee.js'),
  },
  {
    id: 'surfmotu',
    name: 'Motu Mana',
    mode: 'freestyle',
    steamOnly: true,
    note: 'A wall of coral, green mountains behind it, and a swell that does not break so much as fold. Boats full of people watch from the channel, close enough to get wet.',
    buildMs: MAP_BUILD_MS.surfmotu,
    load: () => import('./surf/at/motu.js'),
  },
  {
    id: 'surfstair',
    name: 'Devil\u2019s Stair',
    mode: 'freestyle',
    steamOnly: true,
    note: 'Black boulders under a black cliff at the bottom of the world. The wave has stairs in it. Land them, or do not land.',
    buildMs: MAP_BUILD_MS.surfstair,
    load: () => import('./surf/at/stair.js'),
  },
  /*
   * RYUSEI RING, the car racing mini game, on the owner's ask of 22 December
   * 2026 ("create a gt3 race track where i can race the cars vs bots or real
   * people or chase all the same as the bikes"): a circuit between a harbour
   * and a mountain, its cars to race in or to chase and film
   * (src/maps/gtring/, src/game/gt/). On the downhill maps' pipeline and
   * light; off the board like them.
   */
  {
    id: 'gtring',
    name: 'Ryusei Ring',
    mode: 'freestyle',
    note: 'A race circuit between a harbour and a mountain. Fourteen corners: flat out past the stands, up through the shrine gates, along the ridge and back down to the sea. Get in a car and race it, or chase the pack with your quad and film it.',
    buildMs: MAP_BUILD_MS.gtring,
    load: () => import('./gtring/index.js'),
  },
  /*
   * THE REAL CIRCUITS, the owner's "ensure this works on some classic gt3
   * tracks" of 22 December 2026, and "make them perfect copies of existing
   * famous tracks" of the day after: the same game on the ground, the widths,
   * the kerbs and the hills of eight of them, under names of our own
   * (scripts/gt-circuits.py measures them, NOTICE says off what).
   */
  {
    id: 'gteifel',
    name: 'Eifelwald',
    mode: 'freestyle',
    steamOnly: true,
    note: 'The long one: twenty kilometres of old mountain road through the forest, eighty eight corners, two banked hairpins and one lap to remember it all. Race it, or fly the bridges and chase the cars down the hill.',
    buildMs: MAP_BUILD_MS.gteifel,
    load: () => import('./gtring/eifel.js'),
  },
  {
    id: 'gtparco',
    name: 'Parco Veloce',
    mode: 'freestyle',
    steamOnly: true,
    note: 'A royal park, long straights under the trees, three chicanes and the last corner that never ends. The fastest lap in GT racing, with the old banking still crumbling in the woods.',
    buildMs: MAP_BUILD_MS.gtparco,
    load: () => import('./gtring/parco.js'),
  },
  {
    id: 'gtardennes',
    name: 'Ardennes',
    mode: 'freestyle',
    steamOnly: true,
    note: 'Down the hill, through the dip and flat out up the other side, blind over the top. Seven kilometres of forest, valley and quick corners that the best drivers love most.',
    buildMs: MAP_BUILD_MS.gtardennes,
    load: () => import('./gtring/ardennes.js'),
  },
  {
    id: 'gteifelgp',
    name: 'Eifelwald Short',
    mode: 'freestyle',
    steamOnly: true,
    note: 'The modern circuit beside the old one: a tight first corner in front of the stands, a long climb, a fast last chicane, and room to race wheel to wheel all the way round.',
    buildMs: MAP_BUILD_MS.gteifelgp,
    load: () => import('./gtring/eifelgp.js'),
  },
  {
    id: 'gtreiho',
    name: 'Reiho Speedway',
    mode: 'freestyle',
    steamOnly: true,
    note: 'The circuit under the white mountain: a mile flat out past one long folded roof, a sweep that goes on for ever, and a staircase of slow corners back up the hill. Wide enough to run three cars side by side.',
    buildMs: MAP_BUILD_MS.gtreiho,
    load: () => import('./gtring/reiho.js'),
  },
  {
    id: 'gtmount',
    name: 'Mount Banksia',
    mode: 'freestyle',
    steamOnly: true,
    note: 'A road over a mountain, and a race on it. Up the hill between white walls, along the skyline, down through the gum trees and flat out for home, with nowhere at all to run wide.',
    buildMs: MAP_BUILD_MS.gtmount,
    load: () => import('./gtring/mount.js'),
  },
  {
    id: 'gtridge',
    name: 'Golden Ridge',
    mode: 'freestyle',
    steamOnly: true,
    note: 'Dry golden hills by the sea. Uphill to a crest you cannot see over, then a drop of five storeys in two corners, and a long fast run back to the lake. Short, steep and hard to get right.',
    buildMs: MAP_BUILD_MS.gtridge,
    load: () => import('./gtring/ridge.js'),
  },
  {
    id: 'gtnuit',
    name: 'Grande Nuit',
    mode: 'freestyle',
    steamOnly: true,
    note: 'The long lap through the pines at the end of the day: public road, headlights on, two chicanes on a straight that has no end, and fast curves between the walls while the big wheel turns.',
    buildMs: MAP_BUILD_MS.gtnuit,
    load: () => import('./gtring/nuit.js'),
  },
  /*
   * THE DRIFT PLACES, on the owner's word of 23 December 2026: "make them
   * perfect copies of existing famous tracks". Each is the shape of a real
   * one under a name of our own (src/maps/gtring/venues.js,
   * docs/drift-venues.md); the drift cars run there and nobody races.
   */
  {
    id: 'drhoshi',
    name: 'Hoshizaka Drift Park',
    mode: 'freestyle',
    note: 'A tiny track on a shelf in the hills, cherry trees over it and stands all round: drop off the hill, throw it in past the wall, and climb back up for another go. Chase the drift cars, or take one and join in.',
    buildMs: MAP_BUILD_MS.drhoshi,
    load: () => import('./gtring/drhoshi.js'),
  },
  {
    id: 'drkiri',
    name: 'Kirigaoka Circuit',
    mode: 'freestyle',
    steamOnly: true,
    note: 'A kilometre of old tar in a bowl of cedar hills: a long left that never lets go, a flick right, and drift pairs nose to tail all the way round. Chase them, or take a car and join in.',
    buildMs: MAP_BUILD_MS.drkiri,
    load: () => import('./gtring/drkiri.js'),
  },
  {
    id: 'drtoge',
    name: 'Yamagiri Pass',
    mode: 'freestyle',
    steamOnly: true,
    note: 'A mountain road after dark: nearly four kilometres downhill through the cedars, from the lookout over the valley to the lodge, with five hairpins in a row on the way. Chase the pairs down it by their headlights, or drive it yourself.',
    buildMs: MAP_BUILD_MS.drtoge,
    load: () => import('./gtring/drtoge.js'),
  },
  {
    id: 'drbowl',
    name: 'Palmera Speedway',
    mode: 'freestyle',
    steamOnly: true,
    note: 'A banked speedway under lights at the end of the day, palms down one side and mountains behind. The lap runs along the big wall, over the straight in front of the stand, along the small wall and round the island. Film the pairs with their bumpers on the concrete, or have a go.',
    buildMs: MAP_BUILD_MS.drbowl,
    load: () => import('./gtring/drbowl.js'),
  },
  {
    id: 'drfuta',
    name: 'Futamine Circuit',
    mode: 'freestyle',
    steamOnly: true,
    note: 'A short, fast circuit on a wide plain in the week the rice is ripe, with a twin peaked mountain at the end of the straight. Two kilometres round: two hairpins, a yellow bridge to dive under, a moat full of carp and a last right hander that goes on and on. Chase the pairs, or take a car out yourself.',
    buildMs: MAP_BUILD_MS.drfuta,
    load: () => import('./gtring/drfuta.js'),
  },
  {
    id: 'drmomi',
    name: 'Momijisawa Circuit',
    mode: 'freestyle',
    steamOnly: true,
    note: 'A circuit laid along the floor of a narrow valley in the week its maples turn. Flat out down half a kilometre of straight, a flick left and right round the hairpin, then in and out of the trees and back up the hill. A dirt track, a pond and the pits to look into. Chase the pairs, or take a car out yourself.',
    buildMs: MAP_BUILD_MS.drmomi,
    load: () => import('./gtring/drmomi.js'),
  },
  {
    id: 'drharbor',
    name: 'Port Calista',
    mode: 'freestyle',
    steamOnly: true,
    note: 'City streets by the sea with a wall on both sides: three kilometres past the marina, round the fountain, under the bridges and back to the hairpin by the beach. Film the pairs with their bumpers on the concrete, or drive it yourself.',
    buildMs: MAP_BUILD_MS.drharbor,
    load: () => import('./gtring/drharbor.js'),
  },
  {
    id: 'drclay',
    name: 'Copper Hollow',
    mode: 'freestyle',
    steamOnly: true,
    note: 'Four kilometres of road over red hills and through tall pines. The drift cars come down the long back straight, throw it left and right in the dip and climb out under the bridge. Film them from the banks, or drive the whole lap yourself.',
    buildMs: MAP_BUILD_MS.drclay,
    load: () => import('./gtring/drclay.js'),
  },
  /*
   * EKIMAE DRIFT, on the owner's ask of 31 October 2026: a city map with
   * drift cars to chase, in the manga look of the town. A street drift
   * event round the station district of a harbour town, under an elevated
   * expressway and a brick railway viaduct, with three tandem pairs on the
   * course and Drift Matsuri's filming game (src/maps/ekimae/,
   * src/game/film.js). Built by the built map's pipeline and flown on the
   * five inch at life size; off the board like the houses.
   */
  {
    id: 'ekimae',
    name: 'Ekimae Drift',
    mode: 'freestyle',
    note: 'A street drift event round a station district: under the expressway, under the tracks twice, round the taxi rotary and the petrol station. Chase the tandems, or fly the arcade, the car park and the platforms.',
    buildMs: MAP_BUILD_MS.ekimae,
    load: () => import('./ekimae/index.js'),
  },
  /*
   * KAZESUNA DUNES, on the owner's ask of 31 October 2026 (the Desert entry
   * of the reference list, built as a coast of Japan's own: "we want the
   * maps to feel like manga comic like the town"): a kilometre's slice of
   * a dune coast on the Sea of Japan, its big ridge, its slip face, the
   * pond in the hollow, the camels, the lift and the station, from real
   * coasts and nobody's game (src/maps/dunes/). Built by the built map's
   * pipeline, its sand the plant's floor, flown on the five inch at life
   * size; off the board like the houses.
   */
  {
    id: 'dunes',
    name: 'Kazesuna Dunes',
    mode: 'freestyle',
    note: 'A dune coast on the Sea of Japan, flown on a five inch: surf the big ridge, dive its slip face to the pond, thread the sand fences, the camel hut and the chair lift, and race twelve bamboo gates from the look out to the sea and back.',
    buildMs: MAP_BUILD_MS.dunes,
    load: () => import('./dunes/index.js'),
  },
  /*
   * KAMOME WHARF, on the owner's ask of 31 October 2026 (the dock of his
   * list of new maps, "we want the maps to feel like manga comic like the
   * town"): a container terminal of our own on a Kobe style
   * waterfront at night, built from real terminals' sizes and nothing of
   * anybody's game (src/maps/dock/). Built by the built map's pipeline and
   * flown on the five inch at life size; off the board like the houses.
   */
  {
    id: 'dock',
    name: 'Kamome Wharf',
    mode: 'freestyle',
    note: 'A container terminal at night: canyons of stacked boxes, three ship to shore cranes over a moored ship, the brick warehouse, the gate and the port tower. Drift cars run the apron.',
    buildMs: MAP_BUILD_MS.dock,
    load: () => import('./dock/index.js'),
  },
  /*
   * HAMAKAZE WORKS, on the owner's ask of 31 October 2026 ("we want the
   * maps to feel like manga comic like the town"): a steel and chemical
   * works on a canal basin, of the kind that lines the Keihin coast, life
   * size and flown on the five inch, in the town's cel kit and ink
   * (src/maps/factory/). Built by the built map's pipeline and, like the
   * houses, off the board.
   */
  {
    id: 'factory',
    name: 'Hamakaze Works',
    mode: 'freestyle',
    note: 'Hamakaze Works, flown on a five inch: the steel shop and its crane, the pipe racks and the pipe bridge, the belt gallery, the gas spheres, the tank farm, the control house, the red and white stack and the gantry on the quay.',
    buildMs: MAP_BUILD_MS.factory,
    load: () => import('./factory/index.js'),
  },
  /*
   * SHIOKAZE POINT, on the owner's ask of 31 October 2026 ("we want the
   * maps to feel like manga comic like the town"): a map of our own,
   * a resort on a rock island gone to ruin, five hotel blocks of
   * seven storeys over the sea with balconies to strafe and stair cores to
   * dive, a cliff line, sea stacks and an arch, and a park race of ten
   * gates (src/maps/shiokaze/). Built by the built map's pipeline and flown
   * on the five inch at life size; off the board like the houses.
   */
  {
    id: 'shiokaze',
    name: 'Shiokaze Point',
    mode: 'freestyle',
    note: 'A seaside resort on a rock island, closed for years. Strafe the hotel balconies, dive the stair cores, thread the sea stacks and the arch, and race the ten gates in the park.',
    buildMs: MAP_BUILD_MS.shiokaze,
    load: () => import('./shiokaze/index.js'),
  },
  /*
   * RAICHO RIDGE, on the owner's ask of 31 October 2026 (the map doc's
   * section 1, "Mountain Open", built on the town's manga look): a Japanese
   * Alps ridge of our own with a mountain hut on the col, a ropeway down
   * the south face, a lake and its dam in the valley (src/maps/alps/).
   * Built by the built map's pipeline on its own ground and flown on the
   * five inch at life size; off the board like the houses.
   */
  {
    id: 'alps',
    name: 'Raicho Ridge',
    mode: 'freestyle',
    note: 'A high ridge in the Japanese Alps. Dive the south face from the col, slalom the ropeway towers, thread the mountain hut, and drop to the lake to gap the dam spillway.',
    buildMs: MAP_BUILD_MS.alps,
    load: () => import('./alps/index.js'),
  },
  /*
   * KUMOI TOWERS, on the owner's ask of 31 October 2026 (a tower city to
   * dive, built by Opus, "the maps to feel like manga comic like the
   * town"): a tower district after Nishi-Shinjuku, its old drinking lanes
   * under the viaduct and a tower going up, in the town's cel kit and ink
   * with the towers' window grids painted (src/maps/towers/). Built by the
   * built map's pipeline and flown on the five inch at life size; off the
   * board like the houses.
   */
  {
    id: 'towers',
    name: 'Kumoi Towers',
    mode: 'freestyle',
    note: 'A tower city to dive. Twin crowns from the very top, a sky garden with a hole in it, a narrow slot between two towers, a steel frame going up under two cranes, the expressway, the viaduct, and the old lanes under it all.',
    buildMs: MAP_BUILD_MS.towers,
    load: () => import('./towers/index.js'),
  },
  /*
   * BAKUON DOME, on the owner's ask of 31 October 2026 (a stadium map
   * with monster trucks, "the maps to feel like manga comic like the
   * town"): a dirt floored dome with four trucks running jumps under a
   * trussed roof (src/maps/dome/). Built by the built map's pipeline and
   * flown on the five inch at life size; off the board like the houses.
   */
  {
    id: 'dome',
    name: 'Bakuon Dome',
    mode: 'freestyle',
    note: 'A dirt floored dome with four monster trucks jumping cars and buses under its roof. Chase them over the ramps, thread the roof trusses and strafe the stands.',
    buildMs: MAP_BUILD_MS.dome,
    load: () => import('./dome/index.js'),
  },
  /*
   * KODAMA ONSEN, on the owner's ask of 31 October 2026 (a cedar forest
   * with an abandoned area, in the town's manga look): an abandoned hot
   * spring inn in a Japanese cedar plantation, with a shrine up the hill
   * behind it, our own place built from the real kind of place
   * (src/maps/cedar/). Life size and flown on the five inch, built by the
   * built map's pipeline and, like the houses, off the board.
   */
  {
    id: 'cedar',
    name: 'Kodama Onsen',
    mode: 'freestyle',
    note: 'An abandoned hot spring inn in a cedar forest, flown on a five inch: rows of cedars to slalom, the inn and its bathhouse, the storehouse, a brick chimney, a line of torii and a tunnel of them, the stream and its bridges, and the shrine up the steps.',
    buildMs: MAP_BUILD_MS.cedar,
    load: () => import('./cedar/index.js'),
  },
  /*
   * HOSHINO SHOJI, on the owner's ask of 31 October 2026 for a map from each
   * section of the list of new map ideas, built as a Japanese office: a
   * small trading company's three storey building, goods in on the ground
   * floor, the sales floor and the management floor over it, the roof and
   * the street (src/maps/office/). Flown on a whoop at 3.5 times life size,
   * as Thomas More's Shop is.
   */
  {
    id: 'office',
    name: 'Hoshino Shoji',
    mode: 'freestyle',
    note: 'A trading company after hours, flown on a whoop: the racking downstairs, the desk islands and the meeting booth on the sales floor, the boardroom and the president\'s room upstairs, an empty lift shaft from the top floor to the ground, and the roof.',
    buildMs: MAP_BUILD_MS.office,
    craft: 'whoop65',
    mapScale: 3.5,
    load: () => import('./office/index.js'),
  },
  /*
   * KAZAHANA PLAIN, on the owner's ask of 31 October 2026 (a map in the
   * town's manga look, after the open long range grassland kind of place):
   * a flat Hokkaido plain at the end of autumn, a balloon meet with a chase
   * line of tethered balloons climbing to sixty metres, a winter
   * illumination market, a dairy farm between larch windbreaks, and an old
   * arch viaduct and three wind turbines a mile north (src/maps/kaza/).
   * Built by the built map's pipeline, life size on the five inch; off the
   * board like the houses.
   */
  {
    id: 'kaza',
    name: 'Kazahana Plain',
    mode: 'freestyle',
    note: 'A Hokkaido plain at the first snow, flown on a five inch: climb the balloon meet through four gates of air, thread the winter market\'s lit tunnel and stall gaps, run the red barn and the silos, and cruise the birch avenue a mile north to the old arch viaduct and the wind turbines.',
    buildMs: MAP_BUILD_MS.kaza,
    load: () => import('./kaza/index.js'),
  },
  /*
   * KIRIGAOKA SANATORIUM, on the owner's ask of 31 October 2026: a pre-war
   * hill sanatorium left to the weather, a haikyo in the town's manga look,
   * life size and flown on the five inch: the long corridor, the wards
   * window to window, the roof holes, the clock tower, the chapel, and a
   * park race of ten gates through the grounds (src/maps/sana/). Built by
   * the built map's pipeline and, like the houses, off the board.
   */
  {
    id: 'sana',
    name: 'Kirigaoka Sanatorium',
    mode: 'freestyle',
    note: 'An abandoned sanatorium on a hill. Fly the long corridor, cross the wards window to window, dive the roof holes, thread the clock tower, and race ten gates through the overgrown grounds.',
    buildMs: MAP_BUILD_MS.sana,
    load: () => import('./sana/index.js'),
  },
  /*
   * TANADA RX, section 19 of the owner's map list of 31 October 2026: a
   * rallycross circuit of tarmac and gravel with a jump and a joker, under
   * a hillside of rice terraces, with a pack of rallycross cars racing it
   * (src/maps/rally/). Built by the built map's pipeline in the town's
   * look, flown on the five inch at life size; off the board like Ridgeline
   * MX.
   */
  {
    id: 'rally',
    name: 'Tanada RX',
    mode: 'freestyle',
    note: 'A rallycross circuit of tarmac and gravel under a hillside of rice terraces. Six cars race it, sideways through the hairpins and long over the jump. Chase them over it, thread the grandstand roof, and find the gaps.',
    buildMs: MAP_BUILD_MS.rally,
    load: () => import('./rally/index.js'),
  },
  /*
   * SHIROYAMA FMX, on the owner's ask of 31 October 2026 (the stadium
   * FMX map, "we want the maps to feel like manga comic like the town"):
   * a freestyle motocross show in a castle park, two kickers into dirt
   * landings, a yagura between them, scaffold stands and the keep across
   * the moat, with four riders throwing tricks off the kickers and the
   * camera game of Ridgeline MX (src/maps/fmx/). Built by the built map's
   * pipeline and flown on the five inch at life size; off the board like
   * the houses.
   */
  {
    id: 'fmx',
    name: 'Shiroyama FMX',
    mode: 'freestyle',
    note: 'A freestyle motocross show in a castle park. Riders flip and whip off two kickers over a festival drum tower, with grandstands down both sides and the castle keep across the moat. Follow them off the ramps and film the tricks.',
    buildMs: MAP_BUILD_MS.fmx,
    load: () => import('./fmx/index.js'),
  },
  /*
   * KAZAMI AIRFIELD, on the owner's ask of 31 October 2026 (one of a set
   * of new maps, each built from real places and our own design): a grass strip in a Japanese mountain
   * valley with an arched hangar flown through, terraced paddies, cedar
   * slopes and a race of fourteen gates (src/maps/airfield/). Built by the
   * built map's pipeline in the town's light and flown on the five inch at
   * life size; off the board like the houses.
   */
  {
    id: 'airfield',
    name: 'Kazami Airfield',
    mode: 'freestyle',
    note: 'A grass strip in a mountain valley: fly the arched hangar front to back and through its rafters, the paddies, the cedars, the vinyl houses, the channel under the red bridge, and fourteen gates to fly round it all.',
    buildMs: MAP_BUILD_MS.airfield,
    load: () => import('./airfield/index.js'),
  },
  /*
   * HOTARU VALLEY, on the owner's ask of 31 October 2026 (the Meadow map of
   * the owner's list of new maps, "we want the maps to feel like manga comic
   * like the town"): a countryside of Japan of our own, after Shirakawa-go,
   * the castle ruins, the water wheels of Asakura and the boat houses of
   * Ine, with nothing of any game's in it (src/maps/hotaru/). Built by the
   * built map's pipeline, flown on the five inch at life size, and off the
   * board like the houses.
   */
  {
    id: 'hotaru',
    name: 'Hotaru Valley',
    mode: 'freestyle',
    note: 'A valley in the Japanese countryside: rice paddies and drying racks, thatched farmhouses, a water mill, a shrine with a tunnel of torii, terraces up the hill, a castle ruin, and a fishing harbour with a torii standing in the sea.',
    buildMs: MAP_BUILD_MS.hotaru,
    load: () => import('./hotaru/index.js'),
  },
  /*
   * MOMIJI PASS, on the owner's ask of 31 October 2026 (a mountain pass
   * road map, "we want the maps to feel like manga comic like the town"): a
   * Japanese touge of our own in autumn, a loop of hairpins up one face of
   * a mountain and down the other, a gorge crossed on a red arch bridge, a
   * tunnel under the ridge, a rest stop at the pass, and cars on the road
   * (src/maps/touge/). Built by the built map's pipeline and flown on the
   * five inch at life size; off the board like the houses.
   */
  {
    id: 'touge',
    name: 'Momiji Pass',
    mode: 'freestyle',
    note: 'A mountain pass road in autumn. Hairpins stacked up the mountain, cars to chase, a tunnel under the ridge, a red bridge over the gorge, and a tea house at the top.',
    buildMs: MAP_BUILD_MS.touge,
    load: () => import('./touge/index.js'),
  },
  /*
   * TONBO FEST, on the owner's ask of 31 October 2026: a drone racing
   * festival of our own on a river's sports ground under the levee, in the
   * town's manga look: inflatable gates, the pits, the stage, the stalls,
   * the railway bridge (src/maps/fest/). Built by the built map's pipeline
   * and flown on the five inch at life size; off the board like the houses.
   */
  {
    id: 'fest',
    name: 'Tonbo Fest',
    mode: 'freestyle',
    note: 'A drone racing festival on the river ground under the levee. Sixteen gates in one lap, the pits, the main stage, the food stalls, the sluice gate and the railway bridge over the river.',
    buildMs: MAP_BUILD_MS.fest,
    load: () => import('./fest/index.js'),
  },
  /*
   * HYOURA ISLAND, on the owner's ask of 31 October 2026 (the new
   * maps, section 10, "we want the maps to feel like manga comic
   * like the town"): an island of our own after the drift ice coast of
   * Shiretoko, with its cliffs and waterfalls, its bergs and sea ice, a
   * fishing hamlet and a lighthouse on the cape (src/maps/arctic/). Built
   * by the built map's pipeline and flown on the five inch at life size;
   * off the board like the houses.
   */
  {
    id: 'arctic',
    name: 'Hyoura Island',
    mode: 'freestyle',
    note: 'A winter island in the drift ice. Thread the iceberg arch, skim the floes, dive the cliffs beside the falls, find the grotto behind them and orbit the lighthouse on the cape.',
    buildMs: MAP_BUILD_MS.arctic,
    load: () => import('./arctic/index.js'),
  },
  /*
   * NORTH POLE WORKSHOP, on the owner's ask of 6 December 2026: a toy hall
   * to fly with a whoop, open snow round it for the five inch, and the
   * balloon chase as Santa's sleigh (src/maps/northpole/), built on his
   * "ok lets build it" after two rounds of mock ups. The hall is built at
   * the whoop's scale inside a life size map, as Bardwell's yard track is,
   * so a whoop flies it at room scale (`whoopYard`). `season` lifts it to
   * the head of the freestyle list from 1 December to 6 January, the Santa
   * hats' window, and leaves it where it stands the rest of the year.
   */
  {
    id: 'northpole',
    name: 'North Pole Workshop',
    mode: 'freestyle',
    note: "Santa's village in the late sun. Drop down the chimney into the toy hall, thread the belts, the train tunnel and the mail tube on a whoop, then chase the sleigh over the snow on a five inch.",
    buildMs: MAP_BUILD_MS.northpole,
    whoopYard: true,
    season: [[12, 1], [1, 6]],
    load: () => import('./northpole/index.js'),
  },
  /*
   * SQUADDING QUADS' BANDO and FIELD, partner maps on the owner's ask of
   * 15 December 2026 ("ok lets build it ... Both maps are official"), the
   * two spots Squadding Quads films: Chatterley Whitfield Colliery laid out
   * from OpenStreetMap's footprints (src/maps/sqbando/), and the hilltop
   * tree field from their footage (src/maps/sqtrees/). Official by being
   * shipped, as every world here is. Built on the North Pole's pipeline and
   * pen, crowns drawn as the town's clumps.
   */
  {
    id: 'earth',
    name: 'High Street, Fremantle',
    mode: 'freestyle',
    note: 'A real street, building for building: ride the balconies, thread the arches and drop off the parapets of Fremantle\'s West End.',
    buildMs: MAP_BUILD_MS.earth,
    load: () => import('./earth/index.js'),
  },
  {
    id: 'sqbando',
    name: 'Squadding Quads Bando',
    mode: 'freestyle',
    note: "Squadding Quads' local bando, an old colliery: dive the chimney, thread the headframe towers past the winding wheels, run the trackbed cutting under the gantry and weave the roofless boiler house.",
    buildMs: MAP_BUILD_MS.sqbando,
    load: () => import('./sqbando/index.js'),
  },
  {
    id: 'sqtrees',
    name: 'Squadding Quads Field',
    mode: 'freestyle',
    note: "The hilltop field Squadding Quads flies: knife edge the forked oak, flip under the lone oak's low limb, split the clump and chase the mown stripes, with the town below the edge.",
    buildMs: MAP_BUILD_MS.sqtrees,
    load: () => import('./sqtrees/index.js'),
  },
  /*
   * TSUKIMI DANCHI, on the owner's ask of 31 October 2026 (a city bando,
   * "we want the maps to feel like manga comic like the town"): an
   * abandoned 1970s housing estate in the middle of the town's kind of
   * city, its five storey block holed floor by floor, its annex, its water
   * tank, its boiler house, and the viaduct and the streets round it
   * (src/maps/haikyo/). Built by the built map's pipeline and flown on the
   * five inch at life size; off the board like the houses.
   */
  {
    id: 'haikyo',
    name: 'Tsukimi Danchi',
    mode: 'freestyle',
    note: 'An abandoned housing estate in the middle of the city: a five storey block with its floors falling in, open stair towers, a bridge to the old shopping annex, a water tank on legs, a boiler house and a railway viaduct. Twelve orange plates mark a race through it.',
    buildMs: MAP_BUILD_MS.haikyo,
    load: () => import('./haikyo/index.js'),
  },
  /*
   * HAYATE CIRCUIT, on the owner's ask of 31 October 2026 (section 14 of
   * the map ideas, "Racetrack"): an international road circuit of our own
   * in the Japanese hills in autumn, built from how the real ones are laid
   * out, with GT cars lapping it, a pit building to fly through, a covered
   * grandstand, bridges over the track, a sky wheel in the infield and a
   * volcano on the horizon (src/maps/hayate/). Built by the built map's
   * pipeline and flown on the five inch at life size; off the board like
   * the houses.
   */
  {
    id: 'hayate',
    name: 'Hayate Circuit',
    mode: 'freestyle',
    note: 'A race circuit in the hills in autumn. GT cars lap it flat out: chase them down the straight, thread the pit garages, the grandstand roof and the tunnels under it, the bridges, the giant tyre and the sky wheel.',
    buildMs: MAP_BUILD_MS.hayate,
    load: () => import('./hayate/index.js'),
  },
  /*
   * HINODE PARK, on the owner's ask of 31 October 2026, a city park "like
   * the town", in its manga look: a Japanese ward park with a ball ground,
   * a pond and its drum bridge, a playground and the octopus mountain, and
   * the town's lanes and houses round it (src/maps/park/). Built by the
   * built map's pipeline and flown on the five inch at life size; off the
   * board like the houses.
   */
  {
    id: 'park',
    name: 'Hinode Park',
    mode: 'freestyle',
    note: 'A city park at golden hour: the ball ground and its backstop, the dugouts, the pond and its drum bridge, the octopus mountain in the playground, a shrine in the corner and the lanes round it.',
    buildMs: MAP_BUILD_MS.park,
    load: () => import('./park/index.js'),
  },
  /*
   * YUMEBOSHI LAND, on the owner's ask of 2 November 2026, "a theme park
   * with rides, and a roller coaster to fly the tracks": a theme park in
   * the town's manga look, a coaster with a loop, a lift and a dragon's
   * tunnel, a big wheel, a carousel, a drop tower, teacups, a swing ride,
   * a swinging ship, a castle and a lake (src/maps/yume/). The rides move
   * and are solid where they are, every step. Off the board like the
   * houses.
   */
  {
    id: 'yume',
    name: 'Yumeboshi Land',
    mode: 'freestyle',
    note: 'A theme park at golden hour. Chase the Ryusei coaster up its lift, through the loop and into the dragon\'s mouth, thread the big wheel\'s spokes, race the drop tower down, and fly the castle gate and the haunted house.',
    buildMs: MAP_BUILD_MS.yume,
    load: () => import('./yume/index.js'),
  },
  /*
   * HANABI SOUND, on the owner's ask of 2 November 2026 ("a concert map,
   * massive DJ set with fireworks and crowds, sound desk and all the
   * things you'd find at a concert"): an open air dance festival at dusk,
   * in the town's manga look: the main stage and its LED wall, the DJ on
   * the riser, thousands in front of it, the sound desk, the delay towers,
   * the ferris wheel, and fireworks over the stage (src/maps/concert/).
   * Built by the built map's pipeline and flown on the five inch at life
   * size; off the board like the houses.
   */
  {
    id: 'concert',
    name: 'Hanabi Sound',
    mode: 'freestyle',
    note: 'A dance festival at dusk. The DJ on the riser, the LED wall, thousands in the crowd, the sound desk in the middle, the delay towers, the ferris wheel and fireworks over the stage.',
    buildMs: MAP_BUILD_MS.concert,
    load: () => import('./concert/index.js'),
  },
];

/*
 * THE TRACKS ONLY THE STEAM EDITION HAS. The owner, 2026-12-23: "ensure the
 * car racing games have at least 8 famouse tracks to try, with all but one
 * locked behind steam same for bikes and surf spots". One word on an entry,
 * `steamOnly`, says so, and on the web the entry is taken out of the list
 * here, before anything has read it: a card, a link, a room or a saved
 * setting that names one meets a map this copy does not have, which every
 * one of them has always had an answer to, and nothing of it is ever
 * fetched. ALL_MAPS keeps the lot, for a name to show and for the checks.
 * What a player is told about one is src/share/steamlock.js.
 */
export const ALL_MAPS = Object.freeze([...MAPS]);
if (!TRACKS_UNLOCKED) {
  for (let i = MAPS.length - 1; i >= 0; i -= 1) {
    if (MAPS[i].steamOnly) {
      MAPS.splice(i, 1);
    }
  }
}

/* The entry of a map this copy leaves to the Steam edition, or null. */
export function lockedMap(id) {
  return (!TRACKS_UNLOCKED && ALL_MAPS.find((m) => m.id === id && m.steamOnly)) || null;
}

/* The house's document id (src/maps/house/yard.js), here so the stamps can
 * key the map without loading the house to find it (src/share/stamps.js). */
/*
 * True when a map's `season`, [[month, day], [month, day]] with months from
 * 1 and both ends inclusive, holds `date` by its local calendar. A season
 * may run over the new year. A map with no season is never in one.
 */
export function inSeason(map, date = new Date()) {
  const season = map && map.season;
  if (!season) {
    return false;
  }
  const md = (date.getMonth() + 1) * 100 + date.getDate();
  const from = season[0][0] * 100 + season[0][1];
  const until = season[1][0] * 100 + season[1][1];
  return from > until ? (md >= from || md <= until) : (md >= from && md <= until);
}

/* The maps in season first, each half in the order given. */
export function seasonFirst(maps, date = new Date()) {
  return [...maps.filter((m) => inSeason(m, date)), ...maps.filter((m) => !inSeason(m, date))];
}

/*
 * THE DAY EACH WORLD SHIPPED, so the picker's Newest can place a world
 * among the board's maps (src/picker/picker.js sortShelf). Read from the
 * commit that first added the world's folder, in UTC, on 2026-12-16; a
 * world added after that is added here the day it ships, and the
 * simulator's check:worlds fails on a freestyle world without a day.
 */
export const WORLD_ADDED = {
  city: '2026-08-13T06:03:00Z',
  built: '2026-09-24T12:41:00Z',
  house: '2026-10-17T16:18:00Z',
  heads: '2026-10-20T14:03:00Z',
  bardwell: '2026-10-21T09:45:00Z',
  warehouse: '2026-10-27T12:41:00Z',
  goats: '2026-10-28T06:40:00Z',
  drift: '2026-10-28T08:18:00Z',
  sunny: '2026-10-28T08:58:00Z',
  ball: '2026-10-29T18:29:00Z',
  moto: '2026-10-29T18:46:00Z',
  hayate: '2026-10-31T03:51:00Z',
  kaza: '2026-10-31T03:51:00Z',
  dock: '2026-10-31T03:52:00Z',
  dunes: '2026-10-31T03:52:00Z',
  sana: '2026-10-31T03:52:00Z',
  alps: '2026-10-31T03:53:00Z',
  arctic: '2026-10-31T03:53:00Z',
  dome: '2026-10-31T03:53:00Z',
  hotaru: '2026-10-31T03:53:00Z',
  touge: '2026-10-31T03:53:00Z',
  ekimae: '2026-10-31T03:54:00Z',
  factory: '2026-10-31T03:54:00Z',
  fest: '2026-10-31T03:54:00Z',
  fmx: '2026-10-31T03:54:00Z',
  shiokaze: '2026-10-31T03:54:00Z',
  airfield: '2026-10-31T03:55:00Z',
  cedar: '2026-10-31T03:55:00Z',
  haikyo: '2026-10-31T03:55:00Z',
  office: '2026-10-31T03:56:00Z',
  rally: '2026-10-31T03:56:00Z',
  towers: '2026-10-31T03:59:00Z',
  park: '2026-10-31T04:02:00Z',
  concert: '2026-11-02T15:15:00Z',
  yume: '2026-11-02T15:20:00Z',
  school: '2026-11-08T10:25:00Z',
  northpole: '2026-12-06T06:01:00Z',
  sqbando: '2026-12-15T09:44:00Z',
  earth: '2026-12-24T09:00:00Z',
  sqtrees: '2026-12-15T09:44:00Z',
  dhsteps: '2026-12-22T09:00:00Z',
  dhridge: '2026-12-22T09:00:00Z',
  dhstein: '2026-12-23T04:00:00Z',
  dhboreal: '2026-12-23T04:00:00Z',
  dhkaiser: '2026-12-23T04:00:00Z',
  dhedel: '2026-12-23T04:00:00Z',
  dhloup: '2026-12-23T04:00:00Z',
  dhours: '2026-12-23T04:00:00Z',
  dhrenard: '2026-12-23T04:00:00Z',
  dhhollow: '2026-12-23T04:00:00Z',
  surf: '2026-12-22T14:00:00Z',
  surfcannon: '2026-12-23T03:00:00Z',
  surfbank: '2026-12-23T03:00:00Z',
  surfforte: '2026-12-23T03:00:00Z',
  surffog: '2026-12-23T03:00:00Z',
  surfniho: '2026-12-23T03:00:00Z',
  surfbanshee: '2026-12-23T03:00:00Z',
  surfmotu: '2026-12-23T03:00:00Z',
  surfstair: '2026-12-23T03:00:00Z',
  gtring: '2026-12-22T21:00:00Z',
  gteifel: '2026-12-22T21:00:00Z',
  gtparco: '2026-12-22T21:00:00Z',
  gtardennes: '2026-12-22T21:00:00Z',
  gteifelgp: '2026-12-22T21:00:00Z',
  gtreiho: '2026-12-23T03:00:00Z',
  gtmount: '2026-12-23T03:00:00Z',
  gtridge: '2026-12-23T03:00:00Z',
  gtnuit: '2026-12-23T03:00:00Z',
  drkiri: '2026-12-23T06:00:00Z',
  drhoshi: '2026-12-23T06:00:00Z',
  drtoge: '2026-12-23T06:00:00Z',
  drbowl: '2026-12-23T06:00:00Z',
  drfuta: '2026-12-23T08:00:00Z',
  drmomi: '2026-12-23T08:00:00Z',
  drharbor: '2026-12-23T09:00:00Z',
  drclay: '2026-12-23T09:05:00Z',
};

export const HOUSE_DOC_ID = 'trk-4e0b5e11';

/* Heads' house's document id (src/maps/heads/yard.js), for the same reason. */
export const HEADS_DOC_ID = 'trk-4ead5100';

/* Joshua Bardwell's house's (src/maps/bardwell/yard.js), the same way. */
export const BARDWELL_DOC_ID = 'trk-ba4dbe11';

/* Thomas More's Shop's (src/maps/warehouse/yard.js), the same way. */
export const WAREHOUSE_DOC_ID = 'trk-7a3e0f27';

/* The 90%er goat herding map's (src/maps/goats/yard.js), the same way. */
export const GOATS_DOC_ID = 'trk-90a7c0a7';
/* Sunnyfield's (src/maps/sunny/yard.js), the same way. */
export const SUNNY_DOC_ID = 'trk-5a77f1e1';

/* Drift Matsuri's (src/maps/drift/yard.js), the same way. */
export const DRIFT_DOC_ID = 'trk-d81f7a75';

/* Quad Ball's (src/maps/ball/arena.js), the same way. */
export const BALL_DOC_ID = 'trk-ba11b0a1';
/* Ridgeline MX's (src/maps/moto/yard.js), the same way. */
export const MOTO_DOC_ID = 'trk-3c07e5a1';
/* Kazesuna Dunes' (src/maps/dunes/yard.js), the same way. */
export const DUNES_DOC_ID = 'trk-d07e5a17';
/* Kumoi Towers' (src/maps/towers/yard.js), the same way. */
export const TOWERS_DOC_ID = 'trk-70e15c10';
/* Bakuon Dome's (src/maps/dome/yard.js), the same way. */
export const DOME_DOC_ID = 'trk-b4d0e0e1';
/* Shiokaze Point's (src/maps/shiokaze/yard.js), the same way. */
export const SHIOKAZE_DOC_ID = 'trk-5e1a0ca2';
/* Shiroyama FMX's (src/maps/fmx/yard.js), the same way. */
export const FMX_DOC_ID = 'trk-f3a10c55';
/* Kazami Airfield's (src/maps/airfield/yard.js), the same way. */
export const AIRFIELD_DOC_ID = 'trk-a1f1e1d0';

/* Ekimae Drift's (src/maps/ekimae/yard.js), the same way. */
export const EKIMAE_DOC_ID = 'trk-e4a1d21f';
/* Kamome Wharf's (src/maps/dock/doc.js), the same way. */
export const DOCK_DOC_ID = 'trk-d0c4a3e7';

/* Hamakaze Works' (src/maps/factory/yard.js), the same way. */
export const FACTORY_DOC_ID = 'trk-fac70e31';
/* Kodama Onsen's (src/maps/cedar/yard.js), the same way. */
export const CEDAR_DOC_ID = 'trk-ced4a0e5';
/* Momiji Pass's (src/maps/touge/yard.js), the same way. */
export const TOUGE_DOC_ID = 'trk-70a9e5a1';
/* Kazahana Plain's (src/maps/kaza/yard.js), the same way. */
export const KAZA_DOC_ID = 'trk-ca2a4a7a';
/* Kirigaoka Sanatorium's (src/maps/sana/yard.js), the same way. */
export const SANA_DOC_ID = 'trk-5a7a0b10';

/* Raicho Ridge's (src/maps/alps/yard.js), the same way. */
export const ALPS_DOC_ID = 'trk-a195a1e5';
/* Hoshino Shoji's (src/maps/office/yard.js), the same way. */
export const OFFICE_DOC_ID = 'trk-0f1ce5a1';
/* Tsukimi Danchi's (src/maps/haikyo/yard.js), the same way. */
export const HAIKYO_DOC_ID = 'trk-4a1c7d0e';

/* Hyoura Island's (src/maps/arctic/yard.js), the same way. */
export const ARCTIC_DOC_ID = 'trk-a7c71c00';
/* The North Pole Workshop's (src/maps/northpole/yard.js), the same way. */
export const NORTHPOLE_DOC_ID = 'trk-40e1e2ab';
/* The downhill courses' (src/maps/downhill/yard.js), the same way. */
export const DHSTEPS_DOC_ID = 'trk-d4115e9a';
export const DHRIDGE_DOC_ID = 'trk-d41b1d9e';
/* Ryujin Point's (src/maps/surf/yard.js), the same way. */
export const SURF_DOC_ID = 'trk-5c4f9a7e';
/* Every break there is to surf, in the order they are offered, each by its
 * document. One mini game (src/game/surf.js), nine places. */
export const SURF_SPOTS = {
  surf: SURF_DOC_ID,
  surfcannon: 'trk-5c4f9a80',
  surfbank: 'trk-5c4f9a81',
  surfforte: 'trk-5c4f9a82',
  surffog: 'trk-5c4f9a83',
  surfniho: 'trk-5c4f9a84',
  surfbanshee: 'trk-5c4f9a85',
  surfmotu: 'trk-5c4f9a86',
  surfstair: 'trk-5c4f9a87',
};
export const onWave = (id) => Boolean(SURF_SPOTS[id]);
/* Ryusei Ring's (src/maps/gtring/document.js), the same way. */
export const GTRING_DOC_ID = 'trk-61e3a1f7';
export const GTEIFEL_DOC_ID = 'trk-61e3a1f8';
export const GTPARCO_DOC_ID = 'trk-61e3a1f9';
export const GTARDENNES_DOC_ID = 'trk-61e3a1fa';
export const GTEIFELGP_DOC_ID = 'trk-61e3a1fb';
export const GTREIHO_DOC_ID = 'trk-61e3a1fc';
export const GTMOUNT_DOC_ID = 'trk-61e3a1fd';
export const GTRIDGE_DOC_ID = 'trk-61e3a1fe';
export const GTNUIT_DOC_ID = 'trk-61e3a1ff';
/* Every circuit the GT cars race on, in the order the garage offers them,
 * each by its document. One mini game (src/game/gt/), nine places. */
export const GT_RINGS = {
  gtring: GTRING_DOC_ID, gtreiho: GTREIHO_DOC_ID, gtparco: GTPARCO_DOC_ID, gteifelgp: GTEIFELGP_DOC_ID, gtridge: GTRIDGE_DOC_ID,
  gtardennes: GTARDENNES_DOC_ID, gtnuit: GTNUIT_DOC_ID, gtmount: GTMOUNT_DOC_ID, gteifel: GTEIFEL_DOC_ID,
};
export const onRing = (id) => Boolean(GT_RINGS[id]);
/* Every track the bikes come down, each by its document. One mini game
 * (src/game/ride.js), and the last eight are real ones measured
 * (src/maps/downhill/real/). */
export const HILLS = {
  dhsteps: DHSTEPS_DOC_ID,
  dhridge: DHRIDGE_DOC_ID,
  dhstein: 'trk-0bb8a6a0',
  dhboreal: 'trk-4c02ff11',
  dhkaiser: 'trk-0b92fbe8',
  dhedel: 'trk-944e4bc1',
  dhloup: 'trk-3d655f04',
  dhours: 'trk-2981659f',
  dhrenard: 'trk-7769f98d',
  dhhollow: 'trk-945cc9c1',
};
export const HILL_IDS = Object.keys(HILLS);
export const onHill = (id) => Boolean(HILLS[id]);
/* The drift places (src/maps/gtring/venues.js), each by its document: the same
 * machine, with drift cars on it and no race. */
export const VENUE_DOCS = {
  drkiri: 'trk-d41f7e01',
  drhoshi: 'trk-d41f7e02',
  drtoge: 'trk-d41f7e03',
  drbowl: 'trk-d41f7e04',
  drfuta: 'trk-d41f7e05',
  drmomi: 'trk-d41f7e06',
  drharbor: 'trk-d41f7e07',
  drclay: 'trk-d41f7e08',
};
export const onVenue = (id) => Boolean(VENUE_DOCS[id]);
/* Tanada RX's (src/maps/rally/yard.js), the same way. */
export const RALLY_DOC_ID = 'trk-7a11c0b5';
/* Hotaru Valley's (src/maps/hotaru/yard.js), the same way. */
export const HOTARU_DOC_ID = 'trk-f1ef1ae5';

/*
 * ANY OTHER REAL PLACE, and only on a page that was opened at one. It has an
 * id of its own and not High Street's: a place is somewhere else for every
 * pilot who picks one, so nothing filed under a map's id (its stars, its
 * hours, a run on the board, a room) may be filed under a place's.
 */
if (PLACE) {
  MAPS.push({
    id: 'place',
    name: PLACE.name,
    mode: 'freestyle',
    note: 'A real place, drawn from its own streets and buildings.',
    buildMs: MAP_BUILD_MS.place,
    load: () => import('./earth/index.js').then((m) => ({ buildMap: (shell, onProgress, options) => m.buildAnywhere(shell, onProgress, options, PLACE) })),
  });
}

export function mapById(id) {
  return MAPS.find((m) => m.id === id) ?? MAPS[0];
}

/*
 * THE MAPS THE BOARD KEEPS FREESTYLE RUNS FOR: RUN_MAPS in the board's
 * src/validate.js, which is the copy of record, and check:posts holds the
 * two together. Every other map is off the board without being named
 * anywhere. It was the other way round, each new map to be added to three
 * lists of exceptions, and the two that were not offered a Post row that the
 * board turned down where no pilot could read it.
 */
export const RUN_MAPS = Object.freeze(['city']);
export const keepsRuns = (id) => RUN_MAPS.includes(id);
/* A map's name in the middle of a sentence. */
export const saidName = (id) => (id === 'northpole' ? 'the North Pole Workshop' : mapById(id).name);

/* Tonbo Fest's (src/maps/fest/yard.js), the same way. */
export const FEST_DOC_ID = 'trk-70b0f357';
/* Hayate Circuit's (src/maps/hayate/yard.js), the same way. */
export const HAYATE_DOC_ID = 'trk-4a7a7e01';
/* Hinode Park's (src/maps/park/yard.js), the same way. */
export const PARK_DOC_ID = 'trk-b0e7a1c5';
/* Yumeboshi Land's (src/maps/yume/yard.js), the same way. */
export const YUME_DOC_ID = 'trk-7e3e0b51';
/* Hanabi Sound's (src/maps/concert/yard.js), the same way. */
export const CONCERT_DOC_ID = 'trk-c0dce7a1';
/* Midori Gakuen's (src/maps/school/yard.js), the same way. */
export const SCHOOL_DOC_ID = 'trk-5c400100';
