/*
 * gaterace.js: a race through the gates of a freestyle map, in the order its
 * builder put them. The owner's ask of 2026-12-07: "In the map builder for
 * freestyle maps, make it so I can order race gates I add and that makes a
 * track, and the gates light up in order as a fly and the flight ribbon
 * works."
 *
 * A map's race is the document's own `sequence`, which a map was written
 * without until now (schema.md, "A race on a map"). It is read by the one
 * reader every race track is read by, courseFromDocument
 * (src/game/trackdoc.js), so the order, the way through each gate, the
 * racing line and where each gate sits on that line are the builder's and
 * nobody else's.
 *
 * IT IS TIMED THE WAY A YARD TRACK IS (src/game/yardrace.js), because it is
 * the same thing: a track standing in a map a pilot is free to fly all of.
 * The map stays a freestyle map, with its tricks, gaps and close calls, and
 * the race is timed beside the run: the clock starts on the first gate,
 * the lap is called out, and flying well away from the track puts it back
 * to its first gate. So this returns the object the shell already times a
 * yard track from, with the map's own numbers in it.
 *
 * Pure: no three.js, no page, so scripts/mapgate-check.js flies it.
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

import { courseFromDocument } from '../../game/trackdoc.js';
import { alsoOpenings } from '../../game/race.js';

/*
 * HOW FAR FROM THE TRACK IS TOO FAR, in metres past the furthest thing on
 * it, and how far over its highest point. A map is flown on the five inch,
 * which turns wide: forty metres is a big sweeping turn round the outside
 * gate and back, so a lap is never lost on a line through the track, and a
 * pilot who has gone off to fly the rest of the map has plainly left it.
 */
export const LEAVE_M = 40;
export const LEAVE_ABOVE_M = 30;

/*
 * The map's race, or null when the map has no gates in order.
 *
 *   doc    the map, normalized and seated (src/maps/built/place.js
 *          seatDocument), so a gate on a roof is scored on the roof
 *   spawn  where a run starts on the map, world metres
 *
 * Returns the yard track's shape (src/maps/yardtrack/yardtrack.js): id,
 * name, courseId, trackClass, scale, field, gates as Race takes them, start,
 * centre, leaveR, top, y, line and box, with the course itself as `course`
 * for the flight line.
 */
export function mapRaceOf(doc, spawn = null) {
  if (!doc || !Array.isArray(doc.sequence) || !doc.sequence.length) {
    return null;
  }
  let course;
  try {
    course = courseFromDocument(doc);
  } catch (e) {
    /* A map whose race cannot be read still flies, as a map. */
    console.error('map race: the gates are flown as a map', e);
    return null;
  }
  if (!course || !Array.isArray(course.stations) || !course.stations.length) {
    return null;
  }
  /* A race needs a gate to start it on. A lap of flags alone has no line
   * across it to start a clock, and nothing is timed. */
  if (!course.stations.some((st) => !st.virtual)) {
    return null;
  }
  const gates = course.stations.map((st) => {
    const ap = {
      shape: st.shape === 'circle' || st.shape === 'hex' ? st.shape : 'square',
      index: 0,
      sillH: st.centreY - st.clearH / 2,
      centreY: st.centreY,
      clearW: st.clearW,
      clearH: st.clearH,
    };
    /* A gate with others combined into it scores through any of them, as on
     * a race track (scene.js). */
    const extra = alsoOpenings(ap.centreY, st.also, 1);
    const apertures = extra.length ? [ap, ...extra] : [ap];
    return {
      position: { x: st.x, y: st.baseY, z: st.z },
      heading: st.yaw,
      pitch: st.pitch ?? 0,
      aperture: ap,
      apertures,
      kindName: st.virtual ? 'virtualGate' : 'standardGate',
      elementId: st.elementId,
      apertureIndex: st.apertureIndex,
      flyOrder: st.flyOrder,
      virtual: Boolean(st.virtual),
      ...(st.virtual ? { poleX: st.poleX, poleZ: st.poleZ } : {}),
    };
  });
  const line = (course.line || []).map((p) => ({ x: p.x, y: p.y, z: p.z }));
  /* The middle, the reach and the top, from every gate and the line, which
   * swings wide of them on its turns. */
  let x0 = Infinity;
  let x1 = -Infinity;
  let z0 = Infinity;
  let z1 = -Infinity;
  let top = -Infinity;
  const take = (x, z, h) => {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    z0 = Math.min(z0, z);
    z1 = Math.max(z1, z);
    top = Math.max(top, h);
  };
  for (const g of gates) {
    take(g.position.x, g.position.z, g.position.y + g.aperture.centreY + g.aperture.clearH / 2);
  }
  for (const p of line) {
    take(p.x, p.z, p.y);
  }
  const centre = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
  const reach = Math.hypot((x1 - x0) / 2, (z1 - z0) / 2);
  const start = spawn ? { x: spawn.x, z: spawn.z, yaw: spawn.yaw ?? 0 } : null;
  return {
    id: 'race',
    name: doc.name || 'The race',
    courseId: doc.id || 'map',
    trackClass: 'full',
    scale: 1,
    field: course.field,
    gates,
    start,
    centre,
    leaveR: reach + LEAVE_M,
    top: top + LEAVE_ABOVE_M,
    y: 0,
    line,
    box: { x0, x1, z0, z1, top },
    /* Nothing of the yard's own: no whoop to swap to, no floor logos, and no
     * pipe of its own, because the map stands its gates up itself. */
    ask: null,
    logos: [],
    openings: [],
    course,
  };
}
