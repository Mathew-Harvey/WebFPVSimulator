/*
 * course.js: the two downhill bike courses, as a line and a ground. Pure:
 * no Three.js, no DOM, and arithmetic only (+ - * / and Math.sqrt,
 * Math.floor), because the course's ground is the ground the plant is given
 * under it (./ground.js) and its line is the road the physics module drives
 * the riders along (src/native/world.c section 5). The owner's ask of
 * 22 December 2026: a downhill mountain bike mini game, "2 maps, urban
 * downhill and hardline", where you film the riders with a quad, or ride
 * and are filmed.
 *
 * A COURSE IS WRITTEN AS A RIDER WOULD WALK IT: a list of legs, each so
 * many metres long, turning so many degrees over its length (a steady arc,
 * or straight), falling so much a metre, so wide, and maybe with a feature
 * on it. The line is walked out a metre at a time from the start gate,
 * every step turned by the same small angle, with a sine and cosine of our
 * own (sc below), so the line, and every height read off it, are the same
 * to the bit in Node and in every browser.
 *
 * THE FEATURES, all on straight legs that run along a world axis, because
 * the faces a quad can fly into are boxes and a box here is square to the
 * axes:
 *
 *   stairs   a flight of steps over the whole leg, each `rise` high
 *   gap      a kicker `lip` high, then a hole `gap` metres long and
 *            `depth` under the line (a street, a fire road, a canyon), then
 *            a landing ramp; the rider flies it
 *   drop     the ground falls `height` at the start of the leg, a sheer
 *            face; the rider flies off it to the slope below
 *   step     a step down: a kicker, then the landing `height` lower, no
 *            hole, the face under the lip filled in
 *   roof     the leg runs across a roof `up` metres over the lane under it
 *            (the urban course's rooftop), and ends in a drop; `crib` is a
 *            deck of logs stacked up off the hill instead
 *
 * A gap's street or stream is cut across the hill as far as ./ground.js
 * says, or `reach` metres either side of the line where it says so itself.
 *
 * WHAT IT GIVES: `courseOf(id)` returns the course with its line sampled a
 * metre apart (x, z, the heading, the base height), the ground's profile
 * along it (`surf(s)`, the height the tyres meet at s, a step function on a
 * stair), the riders' line (`rideH(s)`, the surface or a flight's arc),
 * the flights, the faces, the legs and their spans, and the zones the
 * camera judge counts as features.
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

/* ------------------------------------------------------------------ */
/* Arithmetic                                                          */
/* ------------------------------------------------------------------ */

const PI = 3.141592653589793;
const DEG = PI / 180;

/* sin and cos of t, rad, for |t| up to a little over pi, by halving down
 * to a small angle, a series there, and doubling back up: + - * / only. */
export function sc(t, out) {
  let a = t;
  let k = 0;
  while ((a < 0 ? -a : a) > 0.2) {
    a /= 2;
    k += 1;
  }
  const a2 = a * a;
  let s = a * (1 - a2 / 6 * (1 - a2 / 20 * (1 - a2 / 42 * (1 - a2 / 72))));
  let c = 1 - a2 / 2 * (1 - a2 / 12 * (1 - a2 / 30 * (1 - a2 / 56)));
  for (let i = 0; i < k; i += 1) {
    const s2 = 2 * s * c;
    c = c * c - s * s;
    s = s2;
  }
  out.s = s;
  out.c = c;
  return out;
}

/* ------------------------------------------------------------------ */
/* The courses                                                         */
/* ------------------------------------------------------------------ */

/*
 * A leg: { len, turn (degrees, positive to the rider's right), grade (the
 * fall a metre), half (the course's half width), f (a feature, or none),
 * name (what the camera judge and the course map call it) }.
 *
 * The heading is an angle in the world's x, z plane, 0 along +x, 90 along
 * +z. A turn to the rider's right adds to it (seen from above with +x to
 * the right and +z down the page, +z is clockwise from +x).
 */

/*
 * SAKAMICHI STEPS, the urban course: a hillside harbour town of our own,
 * dropped from the shrine terrace at the top to the fish market plaza on
 * the quay, down an avenue of cherries and over a street of paper lanterns,
 * through its lanes, down its stone stairs, along an alley under the
 * washing, over a tram and a canal, across the roof of the bathhouse,
 * through the arcade under the railway and the hall where the ice is kept,
 * and off the end of a loading dock. 1,486 m and 140 m of fall, two minutes
 * near enough: the owner's word of 2026-12-23 is that a track is a minute and
 * a half to three and a half, and the first lay of it was over in thirty five
 * seconds.
 */
const STEPS = {
  id: 'dhsteps',
  name: 'Sakamichi Steps',
  start: { x: -142, z: -122, heading: 0, h: 143 },
  legs: [
    { len: 12, grade: 0.32, half: 2.2, f: { kind: 'start' }, name: 'Shrine drop in' },
    { len: 34, grade: 0.1, half: 2.4, name: 'Cherry avenue' },
    { len: 10, turn: 40, grade: 0.07, half: 2.6, berm: 1 },
    { len: 10, turn: -40, grade: 0.07, half: 2.6, berm: -1 },
    { len: 30, grade: 0.06, half: 2.4, f: { kind: 'gap', at: 6, ramp: 4, lip: 1.1, gap: 9, depth: 3.6, land: 5, reach: 19 }, name: 'Lantern street gap' },
    { len: 28, grade: 0.1, half: 2.4, name: 'Temple lane' },
    { len: 26, grade: 0.07, half: 2.4, wisteria: true, name: 'Wisteria walk' },
    { len: 10, turn: 45, grade: 0.07, half: 2.6, berm: 1 },
    { len: 10, turn: -45, grade: 0.07, half: 2.6, berm: -1 },
    { len: 30, grade: 0.08, half: 1.6, alley: true, name: 'Noodle alley' },
    { len: 24, grade: 0.07, half: 2.4 },
    { len: 26, grade: 0.07, half: 2.4, f: { kind: 'step', at: 3, ramp: 4, lip: 0.5, height: 2.2, land: 9 }, name: 'Garden wall' },
    { len: 13, turn: 90, grade: 0.07, half: 2.6, berm: 1, name: 'Lantern corner' },
    { len: 22, grade: 0.4, half: 2.2, f: { kind: 'stairs', rise: 0.18 }, name: 'Long stairs' },
    { len: 12, grade: 0.05, half: 2.4 },
    { len: 13, turn: 90, grade: 0.06, half: 2.6, berm: 1 },
    { len: 30, grade: 0.08, half: 1.5, alley: true, name: 'Washing alley' },
    { len: 28, grade: 0.07, half: 2.4, f: { kind: 'gap', at: 6, ramp: 4, lip: 1.1, gap: 10, depth: 3.6, land: 5, reach: 19 }, name: 'Tram street gap' },
    { len: 30, grade: 0.07, half: 2.4, bamboo: true, name: 'Bamboo lane' },
    { len: 11, turn: -45, grade: 0.07, half: 2.6, berm: -1 },
    { len: 11, turn: 45, grade: 0.07, half: 2.6, berm: 1 },
    { len: 22, grade: 0.03, half: 2.4, f: { kind: 'roof', up: 3.2, ramp: 5 }, name: 'Bathhouse roof' },
    { len: 27, grade: 0.03, half: 2.4, f: { kind: 'gap', at: 4, ramp: 4, lip: 0.9, gap: 8, depth: 4.6, land: 5, reach: 10 }, name: 'Rooftop gap' },
    { len: 16, grade: 0.12, half: 2.4, f: { kind: 'drop', height: 3.2 }, name: 'Roof drop' },
    { len: 14, grade: 0.07, half: 2.4 },
    { len: 12, turn: 35, grade: 0.07, half: 2.6, berm: 1 },
    { len: 12, turn: -35, grade: 0.07, half: 2.6, berm: -1 },
    { len: 36, grade: 0.06, half: 2.4, hall: true, name: 'Covered market' },
    { len: 13, turn: -90, grade: 0.06, half: 2.6, berm: -1 },
    { len: 16, grade: 0.42, half: 2.0, f: { kind: 'stairs', rise: 0.2 }, name: 'Fish stairs' },
    { len: 15, grade: 0.05, half: 2.6 },
    { len: 13, turn: -90, grade: 0.06, half: 2.6, berm: -1, name: 'Post office corner' },
    { len: 18, grade: 0.07, half: 2.4 },
    { len: 30, grade: 0.1, half: 1.7, arcade: true, name: 'Railway arcade' },
    { len: 12, grade: 0.07, half: 2.4 },
    { len: 24, grade: 0.03, half: 2.2, f: { kind: 'roof', up: 2.6, ramp: 6, crib: true }, name: 'Scaffold run' },
    { len: 16, grade: 0.12, half: 2.4, f: { kind: 'drop', height: 2.6 }, name: 'Scaffold drop' },
    { len: 14, grade: 0.07, half: 2.4 },
    { len: 36, grade: 0.05, half: 2.4, f: { kind: 'gap', at: 7, ramp: 5, lip: 1.4, gap: 12, depth: 5, land: 8, water: true, reach: 19 }, name: 'Canal gap' },
    { len: 12, turn: 45, grade: 0.07, half: 2.6, berm: 1 },
    { len: 20, turn: -90, grade: 0.07, half: 2.6, berm: -1, name: 'Snake lane' },
    { len: 20, turn: 90, grade: 0.07, half: 2.6, berm: 1 },
    { len: 12, turn: -45, grade: 0.07, half: 2.6, berm: -1 },
    { len: 18, grade: 0.13, half: 2.4, f: { kind: 'drop', height: 2.6 }, name: 'School wall drop' },
    { len: 28, grade: 0.08, half: 1.6, alley: true, name: 'Kite alley' },
    { len: 13, turn: 90, grade: 0.06, half: 2.6, berm: 1 },
    { len: 18, grade: 0.4, half: 2.2, f: { kind: 'stairs', rise: 0.18 }, name: 'Clock tower stairs' },
    { len: 15, grade: 0.05, half: 2.4 },
    { len: 13, turn: 90, grade: 0.06, half: 2.6, berm: 1 },
    { len: 16, grade: 0.07, half: 2.4 },
    { len: 32, grade: 0.07, half: 2.4, hall: true, name: 'Ice house' },
    { len: 12, grade: 0.07, half: 2.4 },
    { len: 30, grade: 0.06, half: 2.4, f: { kind: 'gap', at: 6, ramp: 4, lip: 1.2, gap: 10, depth: 3.6, land: 6, reach: 19 }, name: 'Bus street gap' },
    { len: 22, grade: 0.03, half: 2.4, f: { kind: 'roof', up: 3.0, ramp: 5 }, name: 'Warehouse roof' },
    { len: 18, grade: 0.12, half: 2.4, f: { kind: 'drop', height: 3.0 }, name: 'Warehouse drop' },
    { len: 32, grade: 0.07, half: 2.6, stalls: true, name: 'Festival lane' },
    { len: 12, turn: -45, grade: 0.07, half: 2.6, berm: -1 },
    { len: 12, turn: 45, grade: 0.07, half: 2.6, berm: 1 },
    { len: 28, grade: 0.08, half: 1.6, alley: true, name: 'Rope alley' },
    { len: 20, grade: 0.07, half: 2.4 },
    { len: 13, turn: -90, grade: 0.06, half: 2.6, berm: -1 },
    { len: 16, grade: 0.4, half: 2.2, f: { kind: 'stairs', rise: 0.2 }, name: 'Lighthouse stairs' },
    { len: 15, grade: 0.05, half: 2.6 },
    { len: 13, turn: -90, grade: 0.06, half: 2.6, berm: -1 },
    { len: 14, grade: 0.06, half: 2.4 },
    { len: 34, grade: 0.05, half: 2.4, f: { kind: 'gap', at: 7, ramp: 5, lip: 1.3, gap: 11, depth: 4, land: 7, water: true, reach: 19 }, name: 'Slipway gap' },
    { len: 14, grade: 0.07, half: 2.6 },
    { len: 30, grade: 0.04, half: 2.4, f: { kind: 'gap', at: 6, ramp: 4, lip: 1.1, gap: 9, depth: 3, land: 6, water: true, reach: 15 }, name: 'Boat shed gap' },
    { len: 12, turn: -40, grade: 0.07, half: 2.6, berm: -1 },
    { len: 12, turn: 40, grade: 0.07, half: 2.6, berm: 1 },
    { len: 16, grade: 0.06, half: 2.6 },
    { len: 30, grade: 0.07, half: 2.6, f: { kind: 'step', at: 8, ramp: 4, lip: 1.0, height: 2.6, land: 7 }, name: 'Loading dock' },
    { len: 20, grade: 0.06, half: 2.6 },
    { len: 34, turn: 180, grade: 0.06, half: 2.8, berm: 1, name: 'Net loft hairpin' },
    { len: 18, grade: 0.38, half: 3.0, f: { kind: 'stairs', rise: 0.16 }, name: 'Harbour stairs' },
    { len: 26, grade: 0.02, half: 4.0, f: { kind: 'finish', at: 8 }, name: 'Fish market finish' },
  ],
};

/*
 * RAIJIN RIDGE, the big mountain course: a line of our own down a ridge
 * of red rock and pine above a gorge, built as the big freeride lines are,
 * a start hut on the summit, a chute, a rock slab, wooden step downs, a
 * fire road gap, a canyon gap, a cliff drop, a deck of logs built out over
 * the slope, a run of boulders, two gaps one straight after the other and a
 * last jump into the finish arena. 1,798 m and 246 m of fall, two minutes
 * and a quarter.
 */
const RIDGE = {
  id: 'dhridge',
  name: 'Raijin Ridge',
  start: { x: -43, z: -218, heading: 0, h: 265 },
  legs: [
    { len: 12, grade: 0.45, half: 2.2, f: { kind: 'start' }, name: 'Summit hut' },
    { len: 34, grade: 0.26, half: 2.4, name: 'Ridge chute' },
    { len: 16, turn: 45, grade: 0.2, half: 2.6, berm: 1 },
    { len: 26, grade: 0.5, half: 3.0, slab: true, name: 'Red slab' },
    { len: 16, turn: -45, grade: 0.15, half: 2.6, berm: -1 },
    { len: 36, grade: 0.12, half: 2.6, f: { kind: 'step', at: 3, ramp: 4, lip: 0.7, height: 4.2, land: 12 }, name: 'Timber step down' },
    { len: 20, turn: 90, grade: 0.11, half: 2.6, berm: 1 },
    { len: 20, turn: 90, grade: 0.11, half: 2.6, berm: 1, name: 'Eagle turn' },
    { len: 42, grade: 0.12, half: 2.2, forest: true, name: 'Pine chute' },
    { len: 32, grade: 0.1, half: 2.6, f: { kind: 'gap', at: 6, ramp: 5, lip: 1.4, gap: 12, depth: 4.5, land: 6, reach: 22 }, name: 'Fire road gap' },
    { len: 14, turn: -40, grade: 0.1, half: 2.6, berm: -1 },
    { len: 26, turn: 80, grade: 0.1, half: 2.6, berm: 1 },
    { len: 14, turn: -40, grade: 0.1, half: 2.6, berm: -1 },
    { len: 30, grade: 0.12, half: 3.0, rocks: true, name: 'Rock garden' },
    { len: 22, turn: -90, grade: 0.11, half: 2.6, berm: -1 },
    { len: 26, grade: 0.18, half: 2.8, f: { kind: 'drop', height: 6 }, name: 'Cliff drop' },
    { len: 20, turn: -90, grade: 0.11, half: 2.6, berm: -1 },
    { len: 20, grade: 0.14, half: 2.6 },
    { len: 48, grade: 0.07, half: 2.8, f: { kind: 'gap', at: 8, ramp: 6, lip: 1.8, gap: 16.5, depth: 13, land: 10, water: true, reach: 26 }, name: 'Canyon gap' },
    { len: 16, turn: 30, grade: 0.1, half: 2.6, berm: 1 },
    { len: 16, turn: -30, grade: 0.1, half: 2.6, berm: -1 },
    { len: 32, grade: 0.1, half: 2.6, f: { kind: 'roof', up: 2.6, ramp: 7, crib: true }, name: 'Log deck' },
    { len: 24, grade: 0.14, half: 2.8, f: { kind: 'drop', height: 3.4 }, name: 'Deck drop' },
    { len: 20, turn: 90, grade: 0.11, half: 2.6, berm: 1 },
    { len: 30, grade: 0.13, half: 2.6 },
    { len: 20, turn: 90, grade: 0.11, half: 2.6, berm: 1 },
    { len: 26, grade: 0.12, half: 2.8, rocks: true, name: 'Boulder run' },
    { len: 28, grade: 0.08, half: 2.6, f: { kind: 'gap', at: 6, ramp: 4, lip: 1.2, gap: 8, depth: 2.6, land: 5, reach: 11 }, name: 'First twin' },
    { len: 27, grade: 0.08, half: 2.6, f: { kind: 'gap', at: 4, ramp: 4, lip: 1.3, gap: 9, depth: 2.6, land: 5, reach: 11 }, name: 'Second twin' },
    { len: 14, turn: 45, grade: 0.1, half: 2.6, berm: 1 },
    { len: 30, turn: -90, grade: 0.1, half: 2.6, berm: -1, name: 'Ribbon bends' },
    { len: 14, turn: 45, grade: 0.1, half: 2.6, berm: 1 },
    { len: 20, turn: -90, grade: 0.11, half: 2.6, berm: -1 },
    { len: 22, grade: 0.4, half: 3.0, slab: 'dhRockDark', name: 'Black slab' },
    { len: 20, turn: -90, grade: 0.11, half: 2.6, berm: -1 },
    { len: 34, grade: 0.12, half: 2.2, forest: true, name: 'Fern gully' },
    { len: 36, grade: 0.08, half: 2.8, f: { kind: 'gap', at: 6, ramp: 5, lip: 1.5, gap: 13, depth: 7, land: 8, water: true, reach: 22 }, name: 'Waterfall gap' },
    { len: 16, turn: -35, grade: 0.1, half: 2.6, berm: -1 },
    { len: 16, turn: 35, grade: 0.1, half: 2.6, berm: 1 },
    { len: 28, grade: 0.12, half: 2.6, f: { kind: 'step', at: 3, ramp: 4, lip: 0.5, height: 3.2, land: 10 }, name: 'Quarry step' },
    { len: 20, turn: 90, grade: 0.11, half: 2.6, berm: 1 },
    { len: 34, grade: 0.14, half: 2.8, rocks: true, name: 'Quarry rocks' },
    { len: 20, turn: 90, grade: 0.11, half: 2.6, berm: 1 },
    { len: 28, grade: 0.09, half: 2.4, f: { kind: 'roof', up: 2.4, ramp: 7, crib: true }, name: 'Sawmill deck' },
    { len: 27, grade: 0.09, half: 2.6, f: { kind: 'drop', height: 3.0 }, name: 'Sawmill drop' },
    { len: 36, grade: 0.13, half: 2.2, forest: true, name: 'Cedar tunnel' },
    { len: 32, grade: 0.1, half: 2.6, f: { kind: 'gap', at: 6, ramp: 5, lip: 1.4, gap: 12, depth: 4.5, land: 6, reach: 22 }, name: 'Logging road gap' },
    { len: 20, turn: -90, grade: 0.11, half: 2.6, berm: -1 },
    { len: 32, grade: 0.13, half: 2.6 },
    { len: 20, turn: -90, grade: 0.11, half: 2.6, berm: -1 },
    { len: 16, turn: 40, grade: 0.1, half: 2.6, berm: 1 },
    { len: 30, turn: -80, grade: 0.1, half: 2.6, berm: -1, name: 'Stream bends' },
    { len: 16, turn: 40, grade: 0.1, half: 2.6, berm: 1 },
    { len: 30, grade: 0.12, half: 2.8, rocks: true, name: 'River stones' },
    { len: 20, turn: 90, grade: 0.11, half: 2.6, berm: 1 },
    { len: 30, grade: 0.2, half: 2.8, f: { kind: 'drop', height: 4.5 }, name: 'Kestrel drop' },
    { len: 20, turn: 90, grade: 0.11, half: 2.6, berm: 1 },
    { len: 22, grade: 0.07, half: 2.6, f: { kind: 'gap', at: 4, ramp: 4, lip: 1.0, gap: 6, depth: 2.2, land: 4, reach: 9 }, name: 'Rhythm one' },
    { len: 22, grade: 0.07, half: 2.6, f: { kind: 'gap', at: 4, ramp: 4, lip: 1.0, gap: 6.5, depth: 2.2, land: 4, reach: 9 }, name: 'Rhythm two' },
    { len: 24, grade: 0.07, half: 2.6, f: { kind: 'gap', at: 4, ramp: 4, lip: 1.1, gap: 7, depth: 2.2, land: 5, reach: 9 }, name: 'Rhythm three' },
    { len: 16, turn: 35, grade: 0.1, half: 2.6, berm: 1 },
    { len: 16, turn: -35, grade: 0.1, half: 2.6, berm: -1 },
    { len: 38, grade: 0.12, half: 2.2, forest: true, name: 'Moss tunnel' },
    { len: 20, turn: -90, grade: 0.11, half: 2.6, berm: -1 },
    { len: 26, grade: 0.34, half: 3.0, slab: 'dhRockGrey', name: 'River slab' },
    { len: 20, turn: -90, grade: 0.11, half: 2.6, berm: -1 },
    { len: 30, grade: 0.09, half: 2.4, f: { kind: 'roof', up: 2.4, ramp: 7, crib: true }, name: 'Boathouse deck' },
    { len: 24, grade: 0.1, half: 2.6, f: { kind: 'drop', height: 3.0 }, name: 'Boathouse drop' },
    { len: 16, turn: 40, grade: 0.1, half: 2.6, berm: 1 },
    { len: 30, turn: -80, grade: 0.1, half: 2.6, berm: -1, name: 'Last bends' },
    { len: 16, turn: 40, grade: 0.1, half: 2.6, berm: 1 },
    { len: 18, grade: 0.13, half: 2.6 },
    { len: 36, grade: 0.08, half: 2.8, f: { kind: 'gap', at: 6, ramp: 5, lip: 1.5, gap: 12, depth: 3, land: 7, reach: 17 }, name: 'Arena jump' },
    { len: 30, grade: 0.02, half: 5.0, f: { kind: 'finish', at: 8 }, name: 'Finish arena' },
  ],
};

export const COURSES = { dhsteps: STEPS, dhridge: RIDGE };
export const COURSE_IDS = Object.keys(COURSES);

/* ------------------------------------------------------------------ */
/* Walking it out                                                      */
/* ------------------------------------------------------------------ */

/* A sorted polyline [s, h] read at s: the last point at or before s is
 * held flat over a vertical (two points at the same s), so a riser is a
 * riser and not a slope. */
function readProfile(S, H, s) {
  const n = S.length;
  if (s <= S[0]) {
    return H[0];
  }
  if (s >= S[n - 1]) {
    return H[n - 1];
  }
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (S[mid] <= s) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  const span = S[hi] - S[lo];
  if (!(span > 1e-9)) {
    return H[hi];
  }
  return H[lo] + (H[hi] - H[lo]) * ((s - S[lo]) / span);
}

/* A parabola from (a, ha) to (b, hb), `apex` metres over the chord at the
 * middle, read at s; and its slope. */
function arcAt(f, s) {
  const t = (s - f.a) / (f.b - f.a);
  return f.ha + (f.hb - f.ha) * t + 4 * f.apex * t * (1 - t);
}

/*
 * Build a course. Returns
 *   { id, name, length, points: [{ x, z, hx, hz, s, base, leg }],
 *     surf(s), rideH(s), legs: [{ ...leg, s0, s1, heading, axis, dir }],
 *     flights: [{ a, b, ha, hb, apex, kind, name }],
 *     faces: [{ s, top, bottom, leg, kind }], zones, finishS, startS }
 */
const CACHE = new Map();
/* A course made somewhere else, ./real/index.js, to be had by its id. */
export function takeCourse(course) {
  CACHE.set(course.id, course);
}
export function courseOf(id) {
  if (CACHE.has(id)) {
    return CACHE.get(id);
  }
  const spec = COURSES[id];
  if (!spec) {
    throw new Error(`no downhill course ${id}`);
  }
  const SC = { s: 0, c: 1 };
  sc(spec.start.heading * DEG, SC);
  let hx = SC.c;
  let hz = SC.s;
  let x = spec.start.x;
  let z = spec.start.z;
  let heading = spec.start.heading;
  let base = spec.start.h;
  let s = 0;
  const points = [{ x, z, hx, hz, s: 0, base, leg: 0 }];
  /* The surface profile, as [s, h] points, built leg by leg. */
  const PS = [0];
  const PH = [base];
  const legs = [];
  const flights = [];
  const faces = [];
  const zones = [];
  let finishS = null;
  const push = (ss, hh) => {
    PS.push(ss);
    PH.push(hh);
  };
  spec.legs.forEach((leg, li) => {
    const s0 = s;
    const n = Math.max(1, Math.round(leg.len));
    const turn = (leg.turn || 0) * DEG;
    const step = turn / n;
    const R = { s: 0, c: 1 };
    sc(step, R);
    const grade = leg.grade || 0;
    const f = leg.f || null;
    const headingIn = heading;
    /* An axis for a straight leg: 'x+', 'x-', 'z+', 'z-' when it runs
     * along one (a feature needs it), else null. */
    const hd = ((heading % 360) + 360) % 360;
    const axis = turn === 0 && (hd === 0 || hd === 90 || hd === 180 || hd === 270)
      ? ['x+', 'z+', 'x-', 'z-'][hd / 90] : null;
    if (f && f.kind !== 'start' && f.kind !== 'finish' && !axis) {
      throw new Error(`${id} leg ${li} (${leg.name || ''}) has a ${f.kind} on a leg that does not run along an axis`);
    }
    const baseIn = base;
    /* The profile of this leg, in its own s from 0 to len. */
    const fall = (u) => baseIn - grade * u;
    if (!f || f.kind === 'start' || f.kind === 'finish') {
      push(s0 + n, fall(n));
      if (f && f.kind === 'finish') {
        finishS = s0 + (f.at || 0);
      }
    } else if (f.kind === 'stairs') {
      const drop = grade * n;
      const k = Math.max(2, Math.round(drop / (f.rise || 0.18)));
      const tread = n / k;
      const rise = drop / k;
      for (let i = 0; i < k; i += 1) {
        const ua = i * tread;
        const ub = (i + 1) * tread;
        /* a step's tread, then its riser at the far edge */
        push(s0 + ub, baseIn - rise * i);
        push(s0 + ub, baseIn - rise * (i + 1));
      }
      zones.push({ name: leg.name || 'Stairs', s0, s1: s0 + n, kind: 'stairs' });
    } else if (f.kind === 'gap' || f.kind === 'step') {
      const at = f.at;
      const rampEnd = at + f.ramp;
      const lipH = fall(rampEnd) + f.lip;
      push(s0 + at, fall(at));
      push(s0 + rampEnd, lipH);
      if (f.kind === 'gap') {
        const g0 = rampEnd;
        const g1 = rampEnd + f.gap;
        const floor = fall(g0) - f.depth;
        /* the hole: a sheer face under the lip, its floor, a sheer face up
         * to the landing's top, the landing ramp down to the line */
        const landTop = fall(g1) + f.lip * 0.55;
        push(s0 + g0, floor);
        push(s0 + g1, floor);
        push(s0 + g1, landTop);
        push(s0 + g1 + f.land, fall(g1 + f.land));
        push(s0 + n, fall(n));
        faces.push({ s: s0 + g0, top: lipH, bottom: floor, leg: li, kind: 'lip', face: 1 });
        faces.push({ s: s0 + g1, top: landTop, bottom: floor, leg: li, kind: 'landing', face: -1 });
        flights.push({
          a: s0 + g0, b: s0 + g1 + f.land * 0.55, ha: lipH + 0.05, hb: 0, apex: 0, kind: 'gap', name: leg.name || 'Gap', depth: f.depth, floor,
        });
        zones.push({ name: leg.name || 'Gap', s0: s0 + at, s1: s0 + g1 + f.land, kind: 'gap' });
      } else {
        /* the step down: the lip, then everything after it `height` lower */
        const below = fall(rampEnd) - f.height;
        push(s0 + rampEnd, below);
        push(s0 + n, fall(n) - f.height);
        faces.push({ s: s0 + rampEnd, top: lipH, bottom: below, leg: li, kind: 'lip', face: 1 });
        flights.push({
          a: s0 + rampEnd, b: s0 + rampEnd + f.land, ha: lipH + 0.05, hb: 0, apex: 0, kind: 'step', name: leg.name || 'Step down',
        });
        zones.push({ name: leg.name || 'Step down', s0: s0 + at, s1: s0 + rampEnd + f.land + 2, kind: 'step' });
        base -= f.height;
      }
    } else if (f.kind === 'roof') {
      const up = f.up;
      /* a short ramp up onto the roof's edge from the lane, then the roof,
       * level with the line plus `up`; the next leg's drop takes it down */
      push(s0 + f.ramp, fall(f.ramp) + up);
      push(s0 + n, fall(n) + up);
      zones.push({ name: leg.name || 'Roof', s0, s1: s0 + n, kind: 'roof', up });
      base += up;
    } else if (f.kind === 'drop') {
      const h0 = fall(0);
      const h1 = h0 - f.height;
      push(s0, h1);
      push(s0 + n, h1 - grade * n);
      faces.push({ s: s0, top: h0, bottom: h1, leg: li, kind: 'drop', face: 1 });
      flights.push({
        a: s0, b: s0 + Math.min(n - 2, 4 + f.height * 1.4), ha: h0 + 0.05, hb: 0, apex: 0, kind: 'drop', name: leg.name || 'Drop',
      });
      zones.push({ name: leg.name || 'Drop', s0: s0 - 3, s1: s0 + 6 + f.height * 1.4, kind: 'drop' });
      base -= f.height;
    }
    base -= grade * n;
    /* Walk the line out, a metre a step. */
    for (let i = 0; i < n; i += 1) {
      if (step !== 0) {
        /* turned before each metre's move, so a leg of n metres that
         * turns by A is n chords each A / n round from the last */
        const nx = hx * R.c - hz * R.s;
        const nz = hx * R.s + hz * R.c;
        hx = nx;
        hz = nz;
        const l = Math.sqrt(hx * hx + hz * hz);
        hx /= l;
        hz /= l;
      }
      x += hx * (n === 0 ? 0 : leg.len / n);
      z += hz * (n === 0 ? 0 : leg.len / n);
      s += leg.len / n;
      points.push({ x, z, hx, hz, s, base: 0, leg: li });
    }
    heading += leg.turn || 0;
    /* Snap the heading home after an arc, so a straight that should run
     * along an axis runs along it to the bit. */
    if (turn !== 0) {
      const hd2 = ((heading % 360) + 360) % 360;
      if (hd2 % 90 === 0) {
        const q = hd2 / 90;
        hx = q === 0 ? 1 : (q === 2 ? -1 : 0);
        hz = q === 1 ? 1 : (q === 3 ? -1 : 0);
      }
    }
    legs.push({
      ...leg, index: li, s0, s1: s, headingIn, heading, axis, baseIn,
    });
  });
  const length = s;
  for (const p of points) {
    p.base = readProfile(PS, PH, p.s);
  }
  const surf = (ss) => readProfile(PS, PH, ss);
  /* The flights' landings: where the arc meets the ground again. */
  for (const fl of flights) {
    fl.hb = surf(fl.b) + 0.05;
    const L = fl.b - fl.a;
    /* An arc a rider flies at about the course's speed: a lip throws the
     * rider up a little, a long gap more. */
    fl.apex = fl.kind === 'drop' ? 0.35 + L * 0.03 : 0.6 + L * 0.06;
  }
  const rideH = (ss) => {
    for (let i = 0; i < flights.length; i += 1) {
      const fl = flights[i];
      if (ss > fl.a && ss < fl.b) {
        return arcAt(fl, ss);
      }
    }
    return surf(ss);
  };
  /* The stairs, ridden on the line over the nosings, not down every riser. */
  const stairs = legs.filter((l) => l.f && l.f.kind === 'stairs');
  const rideLine = (ss) => {
    for (const l of stairs) {
      if (ss > l.s0 && ss < l.s1) {
        const t = (ss - l.s0) / (l.s1 - l.s0);
        return surf(l.s0) + (surf(l.s1 - 1e-6) - surf(l.s0)) * t + 0.08;
      }
    }
    return rideH(ss);
  };
  const out = {
    id,
    name: spec.name,
    start: spec.start,
    length,
    points,
    profile: { S: PS, H: PH },
    surf,
    rideH,
    rideLine,
    legs,
    flights,
    faces,
    zones,
    startS: 0,
    finishS: finishS === null ? length - 4 : finishS,
  };
  CACHE.set(id, out);
  return out;
}

/* A point on the line at s: { x, z, hx, hz }, between the metre samples. */
export function pointAt(course, s, out = {}) {
  const P = course.points;
  const n = P.length;
  const ss = s < 0 ? 0 : (s > course.length ? course.length : s);
  let i = Math.floor(ss);
  if (i > n - 2) {
    i = n - 2;
  }
  while (i > 0 && P[i].s > ss) {
    i -= 1;
  }
  while (i < n - 2 && P[i + 1].s < ss) {
    i += 1;
  }
  const a = P[i];
  const b = P[i + 1];
  const t = b.s > a.s ? (ss - a.s) / (b.s - a.s) : 0;
  out.x = a.x + (b.x - a.x) * t;
  out.z = a.z + (b.z - a.z) * t;
  let hx = a.hx + (b.hx - a.hx) * t;
  let hz = a.hz + (b.hz - a.hz) * t;
  const l = Math.sqrt(hx * hx + hz * hz) || 1;
  hx /= l;
  hz /= l;
  out.hx = hx;
  out.hz = hz;
  return out;
}

/* The leg at s. */
export function legAt(course, s) {
  const L = course.legs;
  for (let i = 0; i < L.length; i += 1) {
    if (s < L[i].s1) {
      return L[i];
    }
  }
  return L[L.length - 1];
}

/*
 * The course's ground as a wheel meets it: the surface, with every flight
 * of stairs smoothed into a ramp over the nosings, as a bike rolls them, and
 * eased off the last one onto the flat. The foot of a flight was a step down
 * of a hand once, taken in no time at all, and the bike dipped and the
 * rider's eyes jumped a metre with it.
 */
const NOSE = 0.08;
export function wheelGround(course) {
  const stairs = course.legs.filter((l) => l.f && l.f.kind === 'stairs').map((l) => {
    const top = course.surf(l.s0);
    const foot = course.surf(l.s1 - 1e-6);
    const over = foot + NOSE - course.surf(l.s1 + 1e-6);
    const fall = (top - foot) / (l.s1 - l.s0);
    return { s0: l.s0, s1: l.s1, top, fall, over, run: (2 * over) / fall };
  });
  return (s) => {
    for (const f of stairs) {
      if (s > f.s0 && s < f.s1) {
        const u = s - f.s0;
        return f.top - f.fall * u + NOSE * (u < 1 ? u * u * (3 - 2 * u) : 1);
      }
      if (s >= f.s1 && s < f.s1 + f.run) {
        const u = 1 - (s - f.s1) / f.run;
        return course.surf(s) + f.over * u * u;
      }
    }
    return course.surf(s);
  };
}

/* Where the line is timber: the stretches [from, to] of its kickers and its
 * landings. */
export function rampsOf(course) {
  const ramps = [];
  for (const fl of course.flights) {
    const leg = legAt(course, fl.a - 0.01);
    if (leg.f && (leg.f.kind === 'gap' || leg.f.kind === 'step')) {
      ramps.push([leg.s0 + leg.f.at, leg.s0 + leg.f.at + leg.f.ramp]);
      if (leg.f.kind === 'gap') {
        const g1 = leg.s0 + leg.f.at + leg.f.ramp + leg.f.gap;
        ramps.push([g1, g1 + leg.f.land]);
      }
    }
  }
  for (const leg of course.legs) {
    if (leg.f && leg.f.crib) {
      ramps.push([leg.s0, leg.s1]);
    }
  }
  return ramps;
}
