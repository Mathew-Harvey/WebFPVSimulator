/*
 * roomquads.js: which quad each pilot in a room is flying, as a number.
 *
 * The owner's pick of 2026-11-30 on "How should the new quads work in
 * multiplayer rooms?": "Everyone flies their own quad". So a pilot's quad
 * travels with their look (the board's AVATAR_FIELDS `quad`, a number from
 * 0 to 31 like every part of a look), and each page draws every other pilot
 * at that quad's size, with ducts on a whoop.
 *
 * A closed list, and the browser and the Steam game carry the same one,
 * because a room holds both: the browser flies the first two quads, the
 * Steam game all ten, and a page draws a quad it cannot fly as well as one
 * it can, from the two numbers here. 0 is "not said", which a page from
 * before this sends, and is drawn as the room's own quad. Append only: a
 * number is a quad in every page that is out there.
 *
 * `home` is each quad's home scale (configs/airframes.js homeScaleFor), how
 * many times its own world is drawn larger than a five inch's, so a quad's
 * size beside another is the ratio of the two. Data only, no imports, so
 * the room's code loads nothing more for it; tests/roomquads.test.js holds
 * the numbers to the airframes'.
 *
 * This file is part of WebFPV.
 *
 * WebFPV is free software: you can redistribute it and/or modify it under
 * the terms of the GNU General Public License as published by the Free
 * Software Foundation, either version 3 of the License, or (at your option)
 * any later version.
 *
 * WebFPV is distributed in the hope that it will be useful, but WITHOUT ANY
 * WARRANTY, without even the implied warranty of MERCHANTABILITY or FITNESS
 * FOR A PARTICULAR PURPOSE. See the GNU General Public License for more
 * details.
 *
 * You should have received a copy of the GNU General Public License along
 * with WebFPV. If not, see <https://www.gnu.org/licenses/>.
 */

export const ROOM_QUADS = Object.freeze([
  null,
  { id: 'whoop65', home: 3.42885, ducted: true },
  { id: 'f75', home: 2.88686, ducted: true },
  { id: '5inch', home: 1, ducted: false },
  { id: '5inchfs', home: 1, ducted: false },
  { id: 'toothpick', home: 1.81296, ducted: false },
  { id: 'trainer', home: 1.59467, ducted: false },
  { id: '35inch', home: 1.48672, ducted: false },
  { id: 'deadcat', home: 0.93280, ducted: false },
  { id: 'six', home: 0.83655, ducted: false },
  { id: 'lr7', home: 0.66450, ducted: false },
]);

/* The number a pilot's look carries for the quad they fly, 0 for one not
 * on the list. */
export function roomQuadIndex(id) {
  const i = ROOM_QUADS.findIndex((q) => q && q.id === id);
  return i > 0 ? i : 0;
}

/* The quad a look says, or null when it says none this page knows. */
export function roomQuadOf(avatar) {
  const i = avatar && Number.isInteger(avatar.quad) ? avatar.quad : 0;
  return ROOM_QUADS[i] || null;
}
