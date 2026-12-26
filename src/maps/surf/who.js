/*
 * who.js: who somebody on a beach is, worked out from where they stand and
 * from nothing else, so the page that draws them (./folk.js) and the solid a
 * quad flies into agree without either telling the other: whoever is sat down
 * is no taller than they look, and a child is a child.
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


/* What each of them is doing. The first is asked for by name below. */
export const ROLES = ['shade', 'cheer', 'phone', 'hat', 'kid', 'board', 'sit', 'knees'];

const hash = (a, b, c) => {
  const v = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453;
  return v - Math.floor(v);
};

/* `p` is { x, z, cheer }. Returns { role, size, h }: `size` how tall beside
 * the drawing of it, `h` a number of their own, 0 to 1. */
export function whoIs(p) {
  const h = hash(p.x, p.z, 1);
  const k = hash(p.x, p.z, 5);
  /* whoever is there to shout is on their feet */
  const at = p.cheer ? [0.08, 0.5, 0.6, 0.72, 0.94, 1, 1, 1] : [0.15, 0.27, 0.42, 0.56, 0.64, 0.74, 0.88, 1];
  const role = at.findIndex((v) => k <= v);
  return { role, size: 0.93 + 0.13 * hash(p.x, p.z, 3), h };
}

/* The child's place in ROLES. */
export const KID = 4;

/* The same for somebody whose place says what they are doing: 'sit', 'lean',
 * 'stand', 'look' or 'cheer' (./shore.js). */
export function roleOf(x, z, doing) {
  const k = hash(x, z, 5);
  const some = {
    sit: [7, 7, 6], lean: [6], look: [0, 0, 2], cheer: [1, 1, KID],
  }[doing] || [2, 3, 3, 5, 0, KID, 3];
  return some[Math.floor(k * some.length)];
}

/* How high somebody's solid goes over their feet, m: the middle of the ball
 * at the top of it. */
export function topOf(p) {
  const { role, size } = whoIs(p);
  return (role === KID ? 0.92 : (role > 5 ? 0.68 : 1.5)) * size;
}
