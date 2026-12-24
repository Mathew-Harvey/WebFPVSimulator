/*
 * tracks.js: every track of every game on the ground, in the order its page
 * shows them (src/ui/trackpage.js), each as a player reads about it.
 *
 *   id      what the game and its lists call it
 *   map     the map it is on (src/maps/registry.js)
 *   name    ours, never a real place's
 *   line    one plain sentence on what it is like
 *   level   'Easy', 'Medium' or 'Hard'
 *   facts   two or three short ones
 *   art     its picture, when that is not assets/thumbs/<map>.jpg
 *   run     of a track driven a stretch at a time, the one its list is of:
 *           [name, from, to], metres round. It is the first of its stretches
 *           (src/game/drift/stretches.js), which is what is judged there and
 *           what the page opens on. `npm run check:rides` holds the two alike.
 *
 * FREE is the one of each game the web has. The rest are the Steam edition's:
 * the ones with a map of their own are not in the web's copy at all
 * (`steamOnly` in the registry), and the ones on a map anybody may fly are
 * locked to the game and not to the quad (src/share/steamlock.js). A map or
 * a track a player made is in no list here and is never locked: the owner,
 * 2026-12-23, "for user maps, and user created tracks drifting an driving
 * should be available".
 *
 * It says nothing about how a track is driven, scored or built, and imports
 * nothing, so the Steam repository's lists are made from it as it stands.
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

export const FREE = Object.freeze({
  car: 'gtring', drift: 'drhoshi', bike: 'dhsteps', surf: 'surf',
});

export const TRACKS = Object.freeze({
  car: [
    {
      id: 'gtring', map: 'gtring', name: 'Ryusei Ring', level: 'Easy', facts: ['2.6 km', '14 corners'], line: 'Flat out past the harbour, up through the shrine gates and back down to the sea. Start here.',
    },
    {
      id: 'gtreiho', map: 'gtreiho', name: 'Reiho Speedway', level: 'Easy', facts: ['4.6 km', '15 corners'], line: 'A mile flat out under the white mountain, then slow and tight all the way back up the hill. Wide everywhere.',
    },
    {
      id: 'gtparco', map: 'gtparco', name: 'Parco Veloce', level: 'Medium', facts: ['5.8 km', '12 corners'], line: 'Long straights under the trees, three chicanes and a last corner that never ends.',
    },
    {
      id: 'gteifelgp', map: 'gteifelgp', name: 'Eifelwald Short', level: 'Medium', facts: ['5.1 km', '15 corners'], line: 'A tight first corner, a long climb and room to race wheel to wheel all the way round.',
    },
    {
      id: 'gtridge', map: 'gtridge', name: 'Golden Ridge', level: 'Medium', facts: ['3.6 km', '13 corners'], line: 'Short and steep. Uphill to a crest you cannot see over, then a drop of five storeys in two corners.',
    },
    {
      id: 'gtardennes', map: 'gtardennes', name: 'Ardennes', level: 'Hard', facts: ['7.0 km', '19 corners'], line: 'Down the hill, through the dip and flat out up the other side, blind over the top.',
    },
    {
      id: 'gtnuit', map: 'gtnuit', name: 'Grande Nuit', level: 'Hard', facts: ['13.6 km', '35 corners'], line: 'The long lap through the pines with the sun going down, headlights on and very little rest.',
    },
    {
      id: 'gtmount', map: 'gtmount', name: 'Mount Banksia', level: 'Hard', facts: ['6.2 km', '23 corners'], line: 'Up the mountain and down again between white walls, with no room at all to be wrong.',
    },
    {
      id: 'gteifel', map: 'gteifel', name: 'Eifelwald', level: 'Hard', facts: ['20.8 km', '88 corners'], line: 'Old mountain road through the forest, and one long lap to remember it all.',
    },
  ],
  drift: [
    {
      id: 'drhoshi', map: 'drhoshi', name: 'Hoshizaka Drift Park', level: 'Easy', facts: ['540 m', '6 corners'], run: ['The whole lap', 48, Infinity], line: 'Drop off the hill, throw it in past the wall and climb back up for another go. Start here.',
    },
    {
      id: 'drkiri', map: 'drkiri', name: 'Kirigaoka Circuit', level: 'Medium', facts: ['1.0 km', '9 corners'], run: ['The whole lap', 730, Infinity], line: 'One long left at the end of the straight, then throw it the other way. The place to learn to link bends.',
    },
    {
      id: 'drbowl', map: 'drbowl', name: 'Palmera Speedway', level: 'Medium', facts: ['710 m', 'Banked'], run: ['The whole lap', 640, Infinity], line: 'Round the bank with the back bumper on the wall, then down across the island under the lights.',
    },
    {
      id: 'drfuta', map: 'drfuta', name: 'Futamine Circuit', level: 'Hard', facts: ['2.1 km', '7 corners'], run: ['The whole lap', 110, Infinity], line: 'Fast in, sideways round the hairpin by the moat, then a last right that never seems to end.',
    },
    {
      id: 'drmomi', map: 'drmomi', name: 'Momijisawa Circuit', level: 'Medium', facts: ['1.8 km', '13 corners'], run: ['The whole lap', 270, Infinity], line: 'Half a kilometre flat out, a flick left, then hold it right round the hairpin and on into the maples.',
    },
    {
      id: 'drharbor', map: 'drharbor', name: 'Port Calista', level: 'Hard', facts: ['3.2 km', 'City streets'], run: ['The whole lap', 2440, Infinity], line: 'A wall on both sides, palms over your head, and a hairpin by the beach to finish.',
    },
    {
      id: 'drclay', map: 'drclay', name: 'Copper Hollow', level: 'Medium', facts: ['4.1 km', 'Red hills'], run: ['The whole lap', 3440, Infinity], line: 'Down the long straight between the pines, left and right through the dip, and up under the bridge.',
    },
    {
      id: 'drtoge', map: 'drtoge', name: 'Yamagiri Pass', level: 'Hard', facts: ['3.8 km', 'Downhill'], run: ['The whole road', 0, Infinity], line: 'A mountain road at night, two lanes and a rail, and five hairpins one after the other.',
    },
    {
      id: 'drift', map: 'drift', name: 'Drift Matsuri', level: 'Easy', facts: [], art: 'assets/gate/road-drift.jpg', line: 'Wide and fast, under the cherry trees.',
    },
    {
      id: 'dock', map: 'dock', name: 'Kamome Wharf', level: 'Medium', facts: [], art: 'assets/gate/road-dock.jpg', line: 'Long slides between the containers, right by the water.',
    },
    {
      id: 'ekimae', map: 'ekimae', name: 'Ekimae Drift', level: 'Hard', facts: [], art: 'assets/gate/road-ekimae.jpg', line: 'City streets with the walls close on both sides.',
    },
  ],
  bike: [
    {
      id: 'dhsteps', map: 'dhsteps', name: 'Sakamichi Steps', level: 'Easy', facts: ['Harbour town', '1.5 km'], line: 'Down the shrine stairs, along the rooftops and over the canal. Start here.',
    },
    {
      id: 'dhridge', map: 'dhridge', name: 'Raijin Ridge', level: 'Hard', facts: ['Mountain', '1.8 km'], line: 'Off the summit, over the canyon, off the cliff and into the arena.',
    },
    {
      id: 'dhstein', map: 'dhstein', name: 'Steinbock', level: 'Medium', facts: ['Mountain', '1.7 km'], line: 'Rock gardens, a gap over a road and a kicker into the finish field. Fast from the first turn.',
    },
    {
      id: 'dhedel', map: 'dhedel', name: 'Edelweiss Park', level: 'Medium', facts: ['Mountain', '2.1 km'], line: 'Wide and quick at the top, a wall of planks to ride along, then the steepest wood on the hill.',
    },
    {
      id: 'dhrenard', map: 'dhrenard', name: 'Mont Renard', level: 'Medium', facts: ['Mountain', '2.3 km'], line: 'Flat out through the flowers and round the lake, a leap over a gully, then three tables into the crowd.',
    },
    {
      id: 'dhours', map: 'dhours', name: "Pic de l'Ours", level: 'Hard', facts: ['Mountain', '1.8 km'], line: 'Off a bare peak over a town, under a red railway twice, and off a wooden roof into the finish.',
    },
    {
      id: 'dhhollow', map: 'dhhollow', name: 'Timber Hollow', level: 'Hard', facts: ['Mountain', '1.9 km'], line: 'Over a road, down twin ledges and through a very long field of stones, in October mist.',
    },
    {
      id: 'dhboreal', map: 'dhboreal', name: 'Mont Boréal', level: 'Hard', facts: ['Mountain', '2.6 km'], line: 'The longest one. Bare granite at the top, a flat out ski run, and red maples all the way to the river.',
    },
    {
      id: 'dhkaiser', map: 'dhkaiser', name: 'Kaiserhang', level: 'Hard', facts: ['Mountain', '2.1 km'], line: 'Black spruce, wet roots and a leap under the cables, then a golden slope down into the lights.',
    },
    {
      id: 'dhloup', map: 'dhloup', name: 'Plan du Loup', level: 'Hard', facts: ['Mountain', '1.7 km'], line: 'The steepest there is, in the rain. Root stairs, a wall of clay and a leap over a stream at the end.',
    },
  ],
  surf: [
    {
      id: 'surf', map: 'surf', name: 'Ryujin Point', level: 'Medium', facts: ['Right hander', 'Four storeys tall', 'Long wall'], line: 'Winter swell as tall as a temple, and a long wall to run along.',
    },
    {
      id: 'surfcannon', map: 'surfcannon', name: 'Cannon Reef', level: 'Medium', facts: ['Left hander', 'Two storeys tall', 'Square barrel'], line: 'A stone\'s throw off a beach full of people: square, quick and hollow from end to end.',
    },
    {
      id: 'surfbank', map: 'surfbank', name: 'Hundred Mile Bank', level: 'Medium', facts: ['Right hander', 'Six storeys tall', 'Longest ride'], line: 'The top of a drowned mountain, far out of sight of land, and the longest ride of them all.',
    },
    {
      id: 'surfforte', map: 'surfforte', name: 'Forte Grande', level: 'Medium', facts: ['Right hander', 'Seven storeys tall', 'Big drop'], line: 'The tallest wave of all, and white water as big as a house that never tires.',
    },
    {
      id: 'surffog', map: 'surffog', name: 'Foghorn Ledge', level: 'Hard', facts: ['Right hander', 'Five storeys tall', 'Big drop'], line: 'Cold grey water, a drop straight off the ledge, then the rocks.',
    },
    {
      id: 'surfniho', map: 'surfniho', name: 'Niho Nui', level: 'Hard', facts: ['Right hander', 'Six storeys tall', 'Fast wall'], line: 'A fast steep wall with the wind up its face, and a bowl at the end that goes square.',
    },
    {
      id: 'surfbanshee', map: 'surfbanshee', name: 'Banshee Head', level: 'Hard', facts: ['Left hander', 'Four storeys tall', 'Thick barrel'], line: 'A winter storm on a slab of rock, twice as thick as it is tall.',
    },
    {
      id: 'surfmotu', map: 'surfmotu', name: 'Motu Mana', level: 'Hard', facts: ['Left hander', 'Two storeys tall', 'Long barrel'], line: 'It does not break, it folds: one thick glass barrel over live coral.',
    },
    {
      id: 'surfstair', map: 'surfstair', name: 'Devil\u2019s Stair', level: 'Hard', facts: ['Right hander', 'Three storeys tall', 'Steps in the face'], line: 'The face drops away in steps halfway down. Take them in the air and land in the barrel.',
    },
  ],
});

/*
 * THE LISTS: which of the board's a game keeps (the board's src/rides.js and
 * its Games tab, src/ui/listpage.js here, and Steam's), made from the tracks
 * above, so a new track has its lists with its one line and nothing else is
 * typed anywhere but the time nothing honest is under. A track has one list,
 * under its own id, held twice: with help and without. Ryujin Point's is under
 * the name it had when each size of its waves had one: the size that counts
 * kept its list, and the other two are for practice, as they are at every
 * spot. The drift has one more, on the yard everybody has. `part` is what a
 * list is of where it is not of the whole track, and `run` what the drift game
 * calls that stretch of road.
 */
export const LIST_WAYS = Object.freeze([['assist', 'Assisted'], ['manual', 'Manual']]);
/* The two games judges mark: more is better. The other two are timed. */
const JUDGED = ['drift', 'surf'];
const LIST_OF = { surf: 'surf-heavy' };
const YARD = { id: 'built', map: 'built', name: 'Hibari Yard' };

export function listsOf(game) {
  const out = (TRACKS[game] || []).map((t) => ({
    id: LIST_OF[t.id] || t.id, map: t.map, name: t.name, part: t.run ? t.run[0] : '', track: t.id,
    ...(t.run ? { run: t.run[2] === Infinity ? `${t.id}:lap` : `${t.id}:${t.run[1]}-${t.run[2]}` } : null),
  }));
  return (game === 'drift' ? [...out, { ...YARD, track: YARD.id }] : out).map((l) => ({
    ...l, game, marks: JUDGED.includes(game), free: l.track === FREE[game] || l.track === YARD.id,
  }));
}
export const ALL_LISTS = Object.freeze(Object.keys(TRACKS).flatMap(listsOf));
