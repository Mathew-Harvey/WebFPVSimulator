/*
 * mapcattrack.js: the patch of a freestyle map a cat lives on, as the yard
 * cat's lawn reads a track (src/maps/yardtrack/catlawn.js makeLawn). Pure
 * arithmetic, no three.js, so scripts/mapcat-check.js lives a cat on one in
 * Node. See ./mapcat.js for the cat itself.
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

/* How many cats a map flies. Each is a draw call while it is in view and a
 * few microseconds of thinking a frame, so a map is not let fill up with
 * them; the builder says so of any past the third (fs-cats in
 * src/trackbuilder/warnings.js). */
export const MAX_CATS = 3;

/* The piece's defaults, should a document carry none: src/props/types.js. */
const SIZE = 2;
const ROAM = 15;

/*
 * The cat's track, from its placed item (./place.js: el, x, z in the world)
 * and the map's race (./gaterace.js) or null.
 *
 *   id     the piece's id, which seeds the cat, so a map's cat behaves the
 *          same way every time it is flown
 *   scale  Size: world metres to one of the cat's
 *   y      the ground it lives on. The paving, which is at nought: a cat is
 *          put on the ground, never on a roof (the builder seats it there).
 *          On Earth it is the height of the hill it was put on
 *   box    the square it may wander, Roam each way of where it was put
 *   gates, line   the race's, when the map has one, so it keeps out of a
 *          gate's mouth and lies in wait by the line
 */
export function mapCatTrack(item, race = null) {
  const d = (item.el && item.el.dims) || {};
  const size = Number.isFinite(d.size) && d.size > 0 ? d.size : SIZE;
  const roam = Number.isFinite(d.roam) && d.roam > 0 ? d.roam : ROAM;
  return {
    id: item.el && item.el.id ? `cat:${item.el.id}` : 'cat',
    scale: size,
    y: (item.el && item.el.position && item.el.position.z) || 0,
    box: {
      x0: item.x - roam,
      x1: item.x + roam,
      z0: item.z - roam,
      z1: item.z + roam,
    },
    gates: race ? race.gates : [],
    line: race ? race.line : [],
    openings: [],
    logos: [],
    start: null,
  };
}
