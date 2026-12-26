/*
 * driveoptions.js: what a car could do on a map or a track somebody made,
 * told from its document alone and at once, for a page that lists a hundred
 * of them. Pure, and it asks nothing of the map itself: what there really is
 * is found when somebody gets in (src/game/anywhere/site.js), which says so
 * on its own page if this was too hopeful. scripts/anywhere-check.js holds
 * the two to each other.
 *
 *   driveOptions(doc) = { drift, race, why }
 *     drift  whether the drift cars can be driven there
 *     race   'race' for the race cars with rivals, 'trial' for a lap alone
 *            against the clock, '' for neither
 *     why    one line for a player where there is nothing at all, or ''
 *
 * To go there: ui.driveHere(map, wheels) with what is seated, or
 * ui.driveLocal(id, wheels) with one of the player's own (src/ui/ui.js).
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

/* What stands on the ground and takes it up, by its width and depth. */
const HOUSES = new Set(['building', 'bando', 'carpark', 'house', 'warehouse', 'hangar']);

const num = (v) => (Number.isFinite(v) ? v : 0);

function longOf(el) {
  const N = Array.isArray(el.nodes) ? el.nodes : [];
  let L = 0;
  for (let i = 0; i < N.length; i += 1) {
    const a = N[i];
    const b = N[(i + 1) % N.length];
    L += Math.hypot(num(b.x) - num(a.x), num(b.y) - num(a.y));
  }
  return L;
}

export function driveOptions(doc) {
  if (!doc || !doc.field || doc.trackClass === 'micro') {
    return { drift: false, race: '', why: 'This room is too small for a car.' };
  }
  const w = num(doc.field.width);
  const d = num(doc.field.depth);
  const list = Array.isArray(doc.elements) ? doc.elements : [];
  if (doc.mode !== 'freestyle') {
    /* a track stands in a paddock with grass all round it */
    return { drift: true, race: 'race', why: '' };
  }
  let built = 0;
  let loop = false;
  for (const el of list) {
    if (el && HOUSES.has(el.type) && el.dims) {
      built += num(el.dims.width) * num(el.dims.depth);
    }
    loop = loop || Boolean(el && el.type === 'road' && el.closed && longOf(el) > 220 && num(el.dims && el.dims.width) >= 7);
  }
  const share = built / Math.max(1, w * d);
  if (Math.min(w, d) < 12 || share > 0.92) {
    return { drift: false, race: '', why: 'There is no open ground here big enough for a car.' };
  }
  const least = Math.min(w, d);
  let race = '';
  if (loop || (least >= 70 && share < 0.2)) {
    race = 'race';
  } else if (least >= 55 && share < 0.4) {
    race = 'trial';
  }
  return { drift: true, race, why: '' };
}
