/*
 * whendrawn.js: a word when the game has drawn a picture, for the one thing that
 * has to copy it while it is there: a film being saved
 * (src/share/filmsave.js). The canvas keeps nothing once the page has shown
 * it, and the shell passes over a frame whenever the graphics card is behind
 * or a cap is set (gpugate.js), so a copy taken once a frame took black for
 * every one passed over.
 *
 * It costs nothing in flight: the shell looks whether anybody asked, once a
 * picture.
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

export const drawn = { tell: null };

/* `fn` is called after every picture, in the frame that drew it; null for no
 * more. One at a time. */
export function whenDrawn(fn) {
  drawn.tell = fn;
}
